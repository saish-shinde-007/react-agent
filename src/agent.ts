import Anthropic from "@anthropic-ai/sdk";
import { TOOL_DEFS, runTool } from "./tools/index.js";
import { withRetry } from "./retry.js";
import { Trace } from "./trace.js";
import { reflect } from "./reflect.js";
import {
  addUsage,
  computeCostUSD,
  createCounters,
  pricingFor,
  type UsageCounters,
} from "./usage.js";

const DEFAULT_MODEL = "claude-opus-4-7";
const DEFAULT_MAX_TURNS = 10;

const SYSTEM_PROMPT = `You are a careful research assistant that answers questions by using tools.

Your loop:
1. Think step-by-step about what information you need.
2. Call a tool to gather that information.
3. Read the tool result. If it errors, read the error, adapt, try something different.
4. Continue until you have enough to answer.
5. Write a concise final answer. State the key number or fact first, then one short sentence of context.

Rules:
- Prefer one tool call at a time so you can reason about each result before the next.
- Always use the calculator tool for arithmetic — never compute in your head.
- Cite your source when you quote a fact (Wikipedia URL, the exchange-rate date, etc.).
- If you don't have enough information after ~6 tool calls, state what's still missing rather than guessing.`;

export interface RunOptions {
  verbose?: boolean;
  reflect?: boolean;
  maxTurns?: number;
  model?: string;
}

export interface RunResult {
  answer: string;
  turns: number;
  usage: UsageCounters;
  costUSD: number;
  revisedByReflection: boolean;
  trace: string;
}

function firstTextBlock(blocks: Anthropic.ContentBlock[]): string {
  return blocks
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
}

export async function runAgent(
  question: string,
  opts: RunOptions = {}
): Promise<RunResult> {
  const client = new Anthropic();
  const verbose = opts.verbose ?? true;
  const shouldReflect = opts.reflect ?? true;
  const model = opts.model ?? DEFAULT_MODEL;
  const maxTurns = opts.maxTurns ?? DEFAULT_MAX_TURNS;

  const trace = new Trace(verbose);
  const counters = createCounters();
  const messages: Anthropic.MessageParam[] = [
    { role: "user", content: question },
  ];

  let finalText = "";
  let turn = 0;

  while (turn < maxTurns) {
    turn++;

    const response = await withRetry(
      () =>
        client.messages.create({
          model,
          max_tokens: 4096,
          system: SYSTEM_PROMPT,
          tools: TOOL_DEFS,
          // Top-level cache_control auto-places on the last cacheable block —
          // this keeps the growing conversation prefix cached across turns.
          cache_control: { type: "ephemeral" },
          thinking: { type: "adaptive" },
          messages,
        }),
      {
        onRetry: (attempt, delayMs) =>
          trace.note(`  [retry] attempt ${attempt} after ${Math.round(delayMs)}ms`),
      }
    );

    addUsage(counters, response.usage);

    const turnText = firstTextBlock(response.content);
    const toolUseBlocks = response.content.filter(
      (b): b is Anthropic.ToolUseBlock => b.type === "tool_use"
    );

    // Log the turn header with the model's visible thought.
    trace.header(turn, turnText);

    // Always append the full assistant content to history (preserves tool_use ids).
    messages.push({ role: "assistant", content: response.content });

    if (response.stop_reason === "end_turn") {
      finalText = turnText;
      break;
    }

    if (response.stop_reason === "pause_turn") {
      // Server-side tool iteration cap — re-send to continue.
      trace.note(`  [pause_turn] continuing...`);
      continue;
    }

    if (response.stop_reason === "tool_use") {
      const toolResults: Anthropic.ToolResultBlockParam[] = [];
      for (const tu of toolUseBlocks) {
        trace.action(tu.name, tu.input);
        try {
          const observation = await runTool(tu.name, tu.input);
          trace.observation(observation);
          toolResults.push({
            type: "tool_result",
            tool_use_id: tu.id,
            content: observation,
          });
        } catch (e) {
          const msg = (e as Error).message;
          trace.observation(msg, true);
          toolResults.push({
            type: "tool_result",
            tool_use_id: tu.id,
            content: `Error: ${msg}`,
            is_error: true,
          });
        }
      }
      messages.push({ role: "user", content: toolResults });
      continue;
    }

    // Any other stop_reason (max_tokens, stop_sequence, refusal) — end the loop.
    trace.note(`  [stop_reason=${response.stop_reason}] exiting loop`);
    finalText = turnText || `[stopped early: ${response.stop_reason}]`;
    break;
  }

  if (!finalText && turn >= maxTurns) {
    finalText = `[Reached max turns (${maxTurns}) without a final answer]`;
    trace.note(finalText);
  }

  let revised = false;
  if (shouldReflect && finalText && !finalText.startsWith("[")) {
    trace.note(`\n--- reflection ---`);
    const r = await reflect({
      client,
      model,
      question,
      trace: trace.summary(),
      draftAnswer: finalText,
      counters,
    });
    if (r.verdict === "revise" && r.revisedAnswer) {
      trace.note(`  Critic: ${r.critique}`);
      trace.note(`  Revised answer produced.`);
      finalText = r.revisedAnswer;
      revised = true;
    } else {
      trace.note(`  Critic: ${r.critique}`);
    }
  }

  const costUSD = computeCostUSD(counters, pricingFor(model));

  return {
    answer: finalText,
    turns: turn,
    usage: counters,
    costUSD,
    revisedByReflection: revised,
    trace: trace.summary(),
  };
}

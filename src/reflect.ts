import Anthropic from "@anthropic-ai/sdk";
import { withRetry } from "./retry.js";
import { addUsage, type UsageCounters } from "./usage.js";

const CRITIC_SYSTEM = `You are a strict reviewer of another agent's draft answer.

You will receive:
1. The original QUESTION.
2. A TRACE of the agent's reasoning and tool usage.
3. The agent's DRAFT ANSWER.

Check the draft for:
- Correctness (do the numbers add up? do the facts match the trace?)
- Completeness (does it fully answer the question?)
- Unsupported claims (anything in the answer not grounded in the trace?)

Respond in EXACTLY ONE of these two formats, nothing else:

OK: <one sentence confirming the answer is correct and complete>

REVISE: <specific issue, then how to fix it using only facts already in the trace>`;

const REVISE_SYSTEM = `You are the research assistant who produced a draft answer. A reviewer flagged an issue.

Write a single revised final answer based on the reviewer's feedback and the facts already in the trace. Do NOT request new tool calls — you only have the data in the trace. Be concise and correct.`;

export interface ReflectInput {
  client: Anthropic;
  model: string;
  question: string;
  trace: string;
  draftAnswer: string;
  counters: UsageCounters;
}

export interface ReflectOutput {
  verdict: "ok" | "revise";
  critique: string;
  revisedAnswer: string | null;
}

function textOnly(content: Anthropic.ContentBlock[]): string {
  return content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
}

export async function reflect(input: ReflectInput): Promise<ReflectOutput> {
  const { client, model, question, trace, draftAnswer, counters } = input;

  const criticResp = await withRetry(() =>
    client.messages.create({
      model,
      max_tokens: 512,
      system: CRITIC_SYSTEM,
      thinking: { type: "adaptive" },
      messages: [
        {
          role: "user",
          content: `QUESTION:\n${question}\n\nTRACE:\n${trace}\n\nDRAFT ANSWER:\n${draftAnswer}`,
        },
      ],
    })
  );
  addUsage(counters, criticResp.usage);
  const criticText = textOnly(criticResp.content);

  if (/^OK[:\s]/i.test(criticText)) {
    return { verdict: "ok", critique: criticText, revisedAnswer: null };
  }

  const reviseResp = await withRetry(() =>
    client.messages.create({
      model,
      max_tokens: 2048,
      system: REVISE_SYSTEM,
      thinking: { type: "adaptive" },
      messages: [
        {
          role: "user",
          content:
            `QUESTION:\n${question}\n\n` +
            `TRACE:\n${trace}\n\n` +
            `DRAFT ANSWER:\n${draftAnswer}\n\n` +
            `REVIEWER FEEDBACK:\n${criticText}\n\n` +
            `Write the revised final answer now.`,
        },
      ],
    })
  );
  addUsage(counters, reviseResp.usage);

  return {
    verdict: "revise",
    critique: criticText,
    revisedAnswer: textOnly(reviseResp.content),
  };
}

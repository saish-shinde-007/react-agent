import type Anthropic from "@anthropic-ai/sdk";
import { calculator } from "./calculator.js";
import { wikipedia } from "./wikipedia.js";
import { currencyConvert } from "./currency.js";
import { currentDatetime } from "./datetime.js";

export const TOOL_DEFS: Anthropic.Tool[] = [
  {
    name: "calculator",
    description:
      "Evaluate a math expression. Supports arithmetic, parentheses, and common functions (sqrt, sin, log, etc.). " +
      "Use this for every numeric calculation — do not do arithmetic in your head.",
    input_schema: {
      type: "object",
      properties: {
        expression: {
          type: "string",
          description: "A math expression, e.g. '2 + 3 * 4' or 'sqrt(144) / 2'.",
        },
      },
      required: ["expression"],
    },
  },
  {
    name: "wikipedia",
    description:
      "Search Wikipedia for a topic and return a short summary of the top matching article, with a citation URL. " +
      "Use this to look up facts about people, places, events, and concepts.",
    input_schema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "A topic or entity to look up on Wikipedia.",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "currency_convert",
    description: "Convert an amount between two currencies using the current exchange rate (from frankfurter.app).",
    input_schema: {
      type: "object",
      properties: {
        amount: { type: "number", description: "The amount to convert." },
        from: { type: "string", description: "Source currency code (ISO 4217, e.g. USD)." },
        to: { type: "string", description: "Target currency code (ISO 4217, e.g. JPY)." },
      },
      required: ["amount", "from", "to"],
    },
  },
  {
    name: "current_datetime",
    description:
      "Return the current date and time. Optionally in a specific IANA timezone (e.g. 'America/New_York'). " +
      "Default is UTC.",
    input_schema: {
      type: "object",
      properties: {
        timezone: {
          type: "string",
          description: "Optional IANA timezone name.",
        },
      },
    },
  },
];

export async function runTool(name: string, input: unknown): Promise<string> {
  const args = (input ?? {}) as Record<string, unknown>;
  switch (name) {
    case "calculator":
      return calculator(String(args.expression));
    case "wikipedia":
      return await wikipedia(String(args.query));
    case "currency_convert":
      return await currencyConvert(
        Number(args.amount),
        String(args.from),
        String(args.to)
      );
    case "current_datetime":
      return currentDatetime(
        typeof args.timezone === "string" ? args.timezone : undefined
      );
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

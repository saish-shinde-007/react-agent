import type Anthropic from "@anthropic-ai/sdk";

export interface UsageCounters {
  input: number;
  output: number;
  cacheRead: number;
  cacheCreation: number;
}

export function createCounters(): UsageCounters {
  return { input: 0, output: 0, cacheRead: 0, cacheCreation: 0 };
}

export function addUsage(c: UsageCounters, u: Anthropic.Usage): void {
  c.input += u.input_tokens;
  c.output += u.output_tokens;
  c.cacheRead += u.cache_read_input_tokens ?? 0;
  c.cacheCreation += u.cache_creation_input_tokens ?? 0;
}

export interface ModelPricing {
  inputPerMtok: number;
  outputPerMtok: number;
}

// Cache write premium (5-min TTL) and read discount, per Anthropic pricing.
const CACHE_WRITE_PREMIUM = 1.25;
const CACHE_READ_DISCOUNT = 0.1;

export function computeCostUSD(c: UsageCounters, p: ModelPricing): number {
  const inCost =
    (c.input + c.cacheCreation * CACHE_WRITE_PREMIUM + c.cacheRead * CACHE_READ_DISCOUNT) *
    (p.inputPerMtok / 1_000_000);
  const outCost = c.output * (p.outputPerMtok / 1_000_000);
  return inCost + outCost;
}

// Cached pricing — update when Anthropic changes rates.
export const PRICING: Record<string, ModelPricing> = {
  "claude-opus-4-7":   { inputPerMtok: 5.0, outputPerMtok: 25.0 },
  "claude-opus-4-6":   { inputPerMtok: 5.0, outputPerMtok: 25.0 },
  "claude-sonnet-4-6": { inputPerMtok: 3.0, outputPerMtok: 15.0 },
  "claude-haiku-4-5":  { inputPerMtok: 1.0, outputPerMtok: 5.0 },
};

export function pricingFor(model: string): ModelPricing {
  return PRICING[model] ?? PRICING["claude-opus-4-7"]!;
}

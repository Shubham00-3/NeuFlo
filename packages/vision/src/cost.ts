/** Rough token cost accounting (USD per 1M tokens). */

// Keyed by both the alias and the dated full ID, since either may be set via
// VISION_MODEL_*. Sonnet 5 is listed at standard rates, not the promotional
// intro rate, so estimates never come in under actual spend.
const RATES: Record<string, { in: number; out: number }> = {
  "claude-haiku-4-5": { in: 1, out: 5 },
  "claude-haiku-4-5-20251001": { in: 1, out: 5 },
  "claude-sonnet-5": { in: 3, out: 15 },
  "claude-opus-5": { in: 5, out: 25 },
  mock: { in: 0, out: 0 },
};

export function estimateCostUsd(model: string, inputTokens: number, outputTokens: number): number {
  const rate = RATES[model] ?? { in: 3, out: 15 };
  return (inputTokens * rate.in + outputTokens * rate.out) / 1_000_000;
}

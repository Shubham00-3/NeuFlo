/** Rough token cost accounting (USD per 1M tokens). */

const RATES: Record<string, { in: number; out: number }> = {
  "claude-haiku-4-5-20251001": { in: 0.8, out: 4 },
  "claude-sonnet-5": { in: 3, out: 15 },
  mock: { in: 0, out: 0 },
};

export function estimateCostUsd(
  model: string,
  inputTokens: number,
  outputTokens: number,
): number {
  const rate = RATES[model] ?? { in: 3, out: 15 };
  return (inputTokens * rate.in + outputTokens * rate.out) / 1_000_000;
}

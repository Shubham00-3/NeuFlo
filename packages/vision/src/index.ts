/**
 * @neoflo/vision — prompts, tool schemas, providers, cost accounting.
 * Model API keys never ship in the extension; only the backend uses this package.
 */

export * from "./schemas";
export * from "./provider";
export * from "./mock";
export * from "./claude";
export * from "./prompts";
export * from "./cost";

import { MockVisionProvider } from "./mock";
import { ClaudeProvider } from "./claude";
import type { VisionProvider } from "./provider";

export function createVisionProvider(env: {
  VISION_PROVIDER: string;
  ANTHROPIC_API_KEY?: string;
  VISION_MODEL_CHEAP: string;
  VISION_MODEL_STRONG: string;
}): VisionProvider {
  if (env.VISION_PROVIDER === "claude" && env.ANTHROPIC_API_KEY) {
    return new ClaudeProvider({
      apiKey: env.ANTHROPIC_API_KEY,
      modelCheap: env.VISION_MODEL_CHEAP,
      modelStrong: env.VISION_MODEL_STRONG,
    });
  }
  return new MockVisionProvider();
}

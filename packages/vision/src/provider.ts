import type { FrameAnalysis } from "./schemas";

export interface AnalyzeInput {
  frames: Array<{ base64Jpeg: string; capturedAt?: string }>;
  context: {
    url?: string;
    title?: string;
    recentKinds?: string[];
    sessionElapsedMin?: number;
    previousCategory?: string;
  };
  forceStrong?: boolean;
}

export interface AnalyzeResult {
  analysis: FrameAnalysis;
  model: string;
  provider: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
  cacheHit?: boolean;
}

export interface AgentInput {
  question: string;
  tools: Array<{
    name: string;
    description: string;
    input_schema: Record<string, unknown>;
  }>;
  /** Execute a tool server-side; provider only proposes calls. */
  executeTool: (name: string, input: Record<string, unknown>) => Promise<unknown>;
  onToken?: (text: string) => void;
  maxIterations?: number;
}

export interface AgentResult {
  answer: string;
  iterations: number;
  toolsUsed: string[];
  citations: Array<{
    eventId?: string;
    frameId?: string;
    sessionId?: string;
    snippet?: string;
  }>;
}

/**
 * Vision + agent provider abstraction.
 * Implementations: ClaudeProvider, MockVisionProvider.
 * Selected by env VISION_PROVIDER=claude|mock (default mock when no key).
 */
export interface VisionProvider {
  readonly name: string;
  analyzeKeyframes(input: AnalyzeInput): Promise<AnalyzeResult>;
  runAgent(input: AgentInput): Promise<AgentResult>;
}

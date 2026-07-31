import { z } from "zod";

/** Request body for POST /v1/agent/ask. */
export const AgentAskRequest = z.object({
  question: z.string().min(1).max(2000),
  sessionId: z.string().optional(),
  timeRange: z
    .object({
      from: z.string().datetime(),
      to: z.string().datetime(),
    })
    .optional(),
});
export type AgentAskRequest = z.infer<typeof AgentAskRequest>;

/** Final structured result of a completed agent loop. */
export const AgentResult = z.object({
  answer: z.string(),
  citations: z
    .array(
      z.object({
        eventId: z.string().optional(),
        frameId: z.string().optional(),
        sessionId: z.string().optional(),
        snippet: z.string().optional(),
      }),
    )
    .default([]),
  iterations: z.number().int().nonnegative(),
  toolsUsed: z.array(z.string()).default([]),
});
export type AgentResult = z.infer<typeof AgentResult>;

/** Hard cap on agent tool-loop iterations. */
export const AGENT_MAX_ITERATIONS = 6;

import { z } from "zod";

/** Strict vision tool output — no free-form prose beyond summary. */
export const FrameAnalysis = z.object({
  activityCategory: z.enum([
    "reading",
    "writing",
    "coding",
    "reviewing",
    "communication",
    "search",
    "media",
    "shopping",
    "admin",
    "navigation",
    "idle",
    "unknown",
  ]),
  appOrSite: z.string().max(80),
  uiState: z.enum([
    "content",
    "form",
    "modal",
    "loading",
    "error",
    "empty",
    "auth_wall",
    "paywall",
    "unknown",
  ]),
  visualTransition: z.enum([
    "none",
    "modal_opened",
    "modal_closed",
    "navigated",
    "form_submitted",
    "error_appeared",
    "content_loaded",
    "tab_changed",
  ]),
  intent: z.string().max(160),
  entities: z
    .array(
      z.object({
        type: z.enum([
          "repo",
          "file",
          "person",
          "product",
          "document",
          "query",
          "org",
          "other",
        ]),
        value: z.string().max(80),
      }),
    )
    .max(8),
  containsSensitive: z.boolean(),
  summary: z.string().max(240),
  confidence: z.number().min(0).max(1),
});
export type FrameAnalysis = z.infer<typeof FrameAnalysis>;

/** JSON Schema for Anthropic tool input_schema. */
export const FRAME_ANALYSIS_JSON_SCHEMA = {
  type: "object",
  properties: {
    activityCategory: {
      type: "string",
      enum: [
        "reading",
        "writing",
        "coding",
        "reviewing",
        "communication",
        "search",
        "media",
        "shopping",
        "admin",
        "navigation",
        "idle",
        "unknown",
      ],
    },
    appOrSite: { type: "string", maxLength: 80 },
    uiState: {
      type: "string",
      enum: [
        "content",
        "form",
        "modal",
        "loading",
        "error",
        "empty",
        "auth_wall",
        "paywall",
        "unknown",
      ],
    },
    visualTransition: {
      type: "string",
      enum: [
        "none",
        "modal_opened",
        "modal_closed",
        "navigated",
        "form_submitted",
        "error_appeared",
        "content_loaded",
        "tab_changed",
      ],
    },
    intent: { type: "string", maxLength: 160 },
    entities: {
      type: "array",
      maxItems: 8,
      items: {
        type: "object",
        properties: {
          type: {
            type: "string",
            enum: ["repo", "file", "person", "product", "document", "query", "org", "other"],
          },
          value: { type: "string", maxLength: 80 },
        },
        required: ["type", "value"],
      },
    },
    containsSensitive: { type: "boolean" },
    summary: { type: "string", maxLength: 240 },
    confidence: { type: "number", minimum: 0, maximum: 1 },
  },
  required: [
    "activityCategory",
    "appOrSite",
    "uiState",
    "visualTransition",
    "intent",
    "entities",
    "containsSensitive",
    "summary",
    "confidence",
  ],
  additionalProperties: false,
} as const;

import { z } from "zod";

/** Wire schema version for ActivityEvent envelopes. */
export const SCHEMA_VERSION = 1 as const;

/** All activity kinds the extension may emit. */
export const ActivityKind = z.enum([
  "navigation",
  "click",
  "scroll_stop",
  "focus_change",
  "form_submit",
  "copy",
  "paste",
  "download",
  "tab_open",
  "tab_close",
  "tab_switch",
  "visibility_change",
  "idle_start",
  "idle_end",
  "keyframe",
  "visual_state_change",
  "session_start",
  "session_end",
]);
export type ActivityKind = z.infer<typeof ActivityKind>;

/** Sanitized page context attached to many events. */
export const PageContext = z.object({
  url: z.string().url(),
  origin: z.string(),
  title: z.string().max(300),
  pathDepth: z.number().int(),
  lang: z.string().optional(),
  referrerOrigin: z.string().optional(),
});
export type PageContext = z.infer<typeof PageContext>;

/** Descriptor for a DOM element involved in an interaction (no raw CSS path). */
export const ElementDescriptor = z.object({
  role: z.string().optional(),
  tag: z.string(),
  label: z.string().max(120).optional(),
  selectorHash: z.string(),
  boundingBox: z
    .object({
      x: z.number(),
      y: z.number(),
      w: z.number(),
      h: z.number(),
    })
    .optional(),
});
export type ElementDescriptor = z.infer<typeof ElementDescriptor>;

/** Single activity event — client-generated eventId is the idempotency key. */
export const ActivityEvent = z.object({
  eventId: z.string().min(1),
  schemaVersion: z.literal(SCHEMA_VERSION),
  deviceId: z.string().min(1),
  sessionId: z.string().min(1),
  kind: ActivityKind,
  tsClient: z.string().datetime(),
  monotonicMs: z.number(),
  tabId: z.number().int().optional(),
  page: PageContext.optional(),
  element: ElementDescriptor.optional(),
  frameRef: z.string().optional(),
  redactionApplied: z.array(z.string()).default([]),
  meta: z.record(z.unknown()).default({}),
});
export type ActivityEvent = z.infer<typeof ActivityEvent>;

/** Batch envelope for POST /v1/events:batch. */
export const EventBatch = z.object({
  batchId: z.string().min(1),
  deviceId: z.string().min(1),
  sentAt: z.string().datetime(),
  events: z.array(ActivityEvent).min(1).max(200),
});
export type EventBatch = z.infer<typeof EventBatch>;

/** Maximum events accepted in one batch. */
export const EVENT_BATCH_MAX = 200;

/** Soft size budget for a batch payload (bytes). */
export const EVENT_BATCH_MAX_BYTES = 512 * 1024;

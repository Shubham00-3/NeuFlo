import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  doublePrecision,
  jsonb,
  real,
  numeric,
  bigserial,
  date,
  primaryKey,
  index,
  customType,
} from "drizzle-orm/pg-core";

/** pgvector column as opaque number[] for app code. */
const vector = customType<{ data: number[]; driverData: string }>({
  dataType() {
    return "vector(1024)";
  },
  toDriver(value: number[]): string {
    return `[${value.join(",")}]`;
  },
  fromDriver(value: string): number[] {
    if (Array.isArray(value)) return value as unknown as number[];
    const s = String(value).replace(/^\[/, "").replace(/\]$/, "");
    if (!s) return [];
    return s.split(",").map(Number);
  },
});

export const devices = pgTable("devices", {
  id: text("id").primaryKey(),
  apiKeyHash: text("api_key_hash").notNull().unique(),
  label: text("label"),
  userAgent: text("user_agent"),
  consentVersion: integer("consent_version").notNull(),
  consentedAt: timestamp("consented_at", { withTimezone: true }).notNull(),
  retentionDays: integer("retention_days").notNull().default(30),
  paused: boolean("paused").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  deviceId: text("device_id")
    .notNull()
    .references(() => devices.id, { onDelete: "cascade" }),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
  endedAt: timestamp("ended_at", { withTimezone: true }),
  eventCount: integer("event_count").notNull().default(0),
  frameCount: integer("frame_count").notNull().default(0),
  narrative: text("narrative"),
  embedding: vector("embedding"),
});

export const events = pgTable(
  "events",
  {
    id: text("id").primaryKey(),
    deviceId: text("device_id")
      .notNull()
      .references(() => devices.id, { onDelete: "cascade" }),
    sessionId: text("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    tsClient: timestamp("ts_client", { withTimezone: true }).notNull(),
    tsServer: timestamp("ts_server", { withTimezone: true }).notNull().defaultNow(),
    monotonicMs: doublePrecision("monotonic_ms").notNull(),
    tabId: integer("tab_id"),
    url: text("url"),
    origin: text("origin"),
    title: text("title"),
    element: jsonb("element"),
    frameId: text("frame_id"),
    redactionApplied: text("redaction_applied").array().notNull().default([]),
    meta: jsonb("meta").notNull().default({}),
    schemaVersion: integer("schema_version").notNull(),
  },
  (t) => ({
    deviceTs: index("events_device_ts").on(t.deviceId, t.tsClient),
    session: index("events_session").on(t.sessionId, t.monotonicMs),
    origin: index("events_origin").on(t.origin),
    kind: index("events_kind").on(t.kind),
  }),
);

export const frames = pgTable(
  "frames",
  {
    id: text("id").primaryKey(),
    deviceId: text("device_id")
      .notNull()
      .references(() => devices.id, { onDelete: "cascade" }),
    sessionId: text("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    capturedAt: timestamp("captured_at", { withTimezone: true }).notNull(),
    storageKey: text("storage_key").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    bytes: integer("bytes").notNull(),
    dhash: text("dhash").notNull(),
    redactedRegions: integer("redacted_regions").notNull().default(0),
    isKeyframe: boolean("is_keyframe").notNull().default(true),
  },
  (t) => ({
    sessionTime: index("frames_session_time").on(t.sessionId, t.capturedAt),
  }),
);

export const frameAnalyses = pgTable("frame_analyses", {
  id: text("id").primaryKey(),
  frameId: text("frame_id")
    .notNull()
    .references(() => frames.id, { onDelete: "cascade" }),
  model: text("model").notNull(),
  provider: text("provider").notNull(),
  activityCategory: text("activity_category").notNull(),
  appOrSite: text("app_or_site"),
  uiState: text("ui_state"),
  visualTransition: text("visual_transition"),
  intent: text("intent"),
  entities: jsonb("entities").notNull().default([]),
  containsSensitive: boolean("contains_sensitive").notNull().default(false),
  summary: text("summary"),
  confidence: real("confidence"),
  embedding: vector("embedding"),
  inputTokens: integer("input_tokens"),
  outputTokens: integer("output_tokens"),
  costUsd: numeric("cost_usd", { precision: 10, scale: 6 }),
  latencyMs: integer("latency_ms"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const jobs = pgTable("jobs", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  kind: text("kind").notNull(),
  payload: jsonb("payload").notNull(),
  status: text("status").notNull().default("pending"),
  attempts: integer("attempts").notNull().default(0),
  runAfter: timestamp("run_after", { withTimezone: true }).notNull().defaultNow(),
  lastError: text("last_error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const dailyRollups = pgTable(
  "daily_rollups",
  {
    deviceId: text("device_id")
      .notNull()
      .references(() => devices.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
    breakdown: jsonb("breakdown").notNull(),
    topSites: jsonb("top_sites").notNull(),
    framesCaptured: integer("frames_captured").notNull().default(0),
    framesSent: integer("frames_sent").notNull().default(0),
    dedupRatio: real("dedup_ratio"),
    tokensIn: integer("tokens_in").notNull().default(0),
    tokensOut: integer("tokens_out").notNull().default(0),
    costUsd: numeric("cost_usd", { precision: 10, scale: 6 }).notNull().default("0"),
    narrative: text("narrative"),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.deviceId, t.day] }),
  }),
);

export const auditLog = pgTable("audit_log", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  deviceId: text("device_id"),
  action: text("action").notNull(),
  detail: jsonb("detail").notNull().default({}),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
});

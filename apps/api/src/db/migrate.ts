import postgres from "postgres";
import { env } from "../env";

const MIGRATION = `
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS devices (
  id              TEXT PRIMARY KEY,
  api_key_hash    TEXT NOT NULL UNIQUE,
  label           TEXT,
  user_agent      TEXT,
  consent_version INT  NOT NULL,
  consented_at    TIMESTAMPTZ NOT NULL,
  retention_days  INT  NOT NULL DEFAULT 30,
  paused          BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  id           TEXT PRIMARY KEY,
  device_id    TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  started_at   TIMESTAMPTZ NOT NULL,
  ended_at     TIMESTAMPTZ,
  event_count  INT NOT NULL DEFAULT 0,
  frame_count  INT NOT NULL DEFAULT 0,
  narrative    TEXT,
  embedding    VECTOR(1024)
);

CREATE TABLE IF NOT EXISTS events (
  id                TEXT PRIMARY KEY,
  device_id         TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  session_id        TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  kind              TEXT NOT NULL,
  ts_client         TIMESTAMPTZ NOT NULL,
  ts_server         TIMESTAMPTZ NOT NULL DEFAULT now(),
  monotonic_ms      DOUBLE PRECISION NOT NULL,
  tab_id            INT,
  url               TEXT,
  origin            TEXT,
  title             TEXT,
  element           JSONB,
  frame_id          TEXT,
  redaction_applied TEXT[] NOT NULL DEFAULT '{}',
  meta              JSONB NOT NULL DEFAULT '{}',
  schema_version    INT NOT NULL
);
CREATE INDEX IF NOT EXISTS events_device_ts ON events (device_id, ts_client DESC);
CREATE INDEX IF NOT EXISTS events_session ON events (session_id, monotonic_ms);
CREATE INDEX IF NOT EXISTS events_origin ON events (origin);
CREATE INDEX IF NOT EXISTS events_kind ON events (kind);

CREATE TABLE IF NOT EXISTS frames (
  id            TEXT PRIMARY KEY,
  device_id     TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  session_id    TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  captured_at   TIMESTAMPTZ NOT NULL,
  storage_key   TEXT NOT NULL,
  width         INT NOT NULL,
  height        INT NOT NULL,
  bytes         INT NOT NULL,
  dhash         TEXT NOT NULL,
  redacted_regions INT NOT NULL DEFAULT 0,
  is_keyframe   BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS frames_session_time ON frames (session_id, captured_at DESC);

CREATE TABLE IF NOT EXISTS frame_analyses (
  id                TEXT PRIMARY KEY,
  frame_id          TEXT NOT NULL REFERENCES frames(id) ON DELETE CASCADE,
  model             TEXT NOT NULL,
  provider          TEXT NOT NULL,
  activity_category TEXT NOT NULL,
  app_or_site       TEXT,
  ui_state          TEXT,
  visual_transition TEXT,
  intent            TEXT,
  entities          JSONB NOT NULL DEFAULT '[]',
  contains_sensitive BOOLEAN NOT NULL DEFAULT FALSE,
  summary           TEXT,
  confidence        REAL,
  embedding         VECTOR(1024),
  input_tokens      INT,
  output_tokens     INT,
  cost_usd          NUMERIC(10,6),
  latency_ms        INT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS jobs (
  id          BIGSERIAL PRIMARY KEY,
  kind        TEXT NOT NULL,
  payload     JSONB NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending',
  attempts    INT NOT NULL DEFAULT 0,
  run_after   TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_error  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS jobs_claim ON jobs (status, run_after) WHERE status = 'pending';

CREATE TABLE IF NOT EXISTS daily_rollups (
  device_id     TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  day           DATE NOT NULL,
  breakdown     JSONB NOT NULL,
  top_sites     JSONB NOT NULL,
  frames_captured INT NOT NULL DEFAULT 0,
  frames_sent     INT NOT NULL DEFAULT 0,
  dedup_ratio     REAL,
  tokens_in       INT NOT NULL DEFAULT 0,
  tokens_out      INT NOT NULL DEFAULT 0,
  cost_usd        NUMERIC(10,6) NOT NULL DEFAULT 0,
  narrative       TEXT,
  PRIMARY KEY (device_id, day)
);

CREATE TABLE IF NOT EXISTS audit_log (
  id         BIGSERIAL PRIMARY KEY,
  device_id  TEXT,
  action     TEXT NOT NULL,
  detail     JSONB NOT NULL DEFAULT '{}',
  at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;

async function main() {
  const sql = postgres(env.DATABASE_URL, { max: 1 });
  console.log("[migrate] applying schema…");
  await sql.unsafe(MIGRATION);
  console.log("[migrate] done");
  await sql.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

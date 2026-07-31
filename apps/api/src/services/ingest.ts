import { EventBatch, SCHEMA_VERSION } from "@neoflo/shared";
import { sql as dsql } from "drizzle-orm";
import { db, sql } from "../db/client";
import { events, sessions } from "../db/schema";

export async function ensureSession(deviceId: string, sessionId: string, ts: Date): Promise<void> {
  const tsIso = ts.toISOString();
  await sql`
    INSERT INTO sessions (id, device_id, started_at)
    VALUES (${sessionId}, ${deviceId}, ${tsIso})
    ON CONFLICT (id) DO NOTHING
  `;
}

export async function ingestBatch(deviceId: string, raw: unknown) {
  const parsed = EventBatch.safeParse(raw);
  if (!parsed.success) {
    return {
      accepted: [] as string[],
      rejected: [{ id: "_batch", reason: parsed.error.message }],
    };
  }
  const batch = parsed.data;
  if (batch.deviceId !== deviceId) {
    return {
      accepted: [] as string[],
      rejected: [{ id: "_batch", reason: "deviceId_mismatch" }],
    };
  }

  const accepted: string[] = [];
  const rejected: Array<{ id: string; reason: string }> = [];

  for (const ev of batch.events) {
    if (ev.schemaVersion !== SCHEMA_VERSION) {
      rejected.push({ id: ev.eventId, reason: "unsupported_schemaVersion" });
      continue;
    }
    if (ev.deviceId !== deviceId) {
      rejected.push({ id: ev.eventId, reason: "deviceId_mismatch" });
      continue;
    }
    try {
      const ts = new Date(ev.tsClient);
      const tsIso = ts.toISOString();
      await ensureSession(deviceId, ev.sessionId, ts);
      const elementJson = JSON.stringify(ev.element ?? null);
      const metaJson = JSON.stringify(ev.meta ?? {});
      const redactions = ev.redactionApplied ?? [];
      await sql`
        INSERT INTO events (
          id, device_id, session_id, kind, ts_client, monotonic_ms, tab_id,
          url, origin, title, element, frame_id, redaction_applied, meta, schema_version
        ) VALUES (
          ${ev.eventId}, ${deviceId}, ${ev.sessionId}, ${ev.kind}, ${tsIso}, ${ev.monotonicMs},
          ${ev.tabId ?? null}, ${ev.page?.url ?? null}, ${ev.page?.origin ?? null},
          ${ev.page?.title ?? null}, ${elementJson}::jsonb,
          ${ev.frameRef ?? null}, ${redactions}, ${metaJson}::jsonb,
          ${ev.schemaVersion}
        )
        ON CONFLICT (id) DO NOTHING
      `;
      await sql`
        UPDATE sessions SET event_count = event_count + 1
        WHERE id = ${ev.sessionId}
      `;
      accepted.push(ev.eventId);
    } catch (err) {
      rejected.push({ id: ev.eventId, reason: String(err) });
    }
  }

  return { accepted, rejected };
}

// silence unused import lint for drizzle tables in some tooling
void events;
void sessions;
void db;
void dsql;

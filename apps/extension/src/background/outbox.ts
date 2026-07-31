/**
 * Offline-first outbox: batch flush with idempotent delivery.
 */
import {
  OUTBOX_BATCH_COUNT,
  OUTBOX_MAX_ATTEMPTS,
  OUTBOX_MAX_BYTES,
  SCHEMA_VERSION,
  newId,
  type ActivityEvent,
} from "@neoflo/shared";
import {
  deadLetterPut,
  outboxCount,
  outboxGetReady,
  outboxPut,
  outboxRemove,
  outboxUpdate,
  nextBackoffMs,
  localEventPut,
} from "../lib/idb";
import { loadConfig } from "../lib/config";
import { logger } from "../lib/logger";

let lastFlushAt = 0;

export type EnqueuePartial = {
  eventId?: string;
  deviceId?: string;
  sessionId: string;
  kind: ActivityEvent["kind"];
  tsClient?: string;
  monotonicMs?: number;
  tabId?: number;
  page?: ActivityEvent["page"];
  element?: ActivityEvent["element"];
  frameRef?: string;
  redactionApplied?: string[];
  meta?: Record<string, unknown>;
};

export async function enqueueEvent(partial: EnqueuePartial): Promise<string> {
  const cfg = await loadConfig();
  const event: ActivityEvent = {
    eventId: partial.eventId ?? newId(),
    schemaVersion: SCHEMA_VERSION,
    deviceId: partial.deviceId || cfg.deviceId || "local",
    sessionId: partial.sessionId,
    kind: partial.kind,
    tsClient: partial.tsClient ?? new Date().toISOString(),
    monotonicMs: partial.monotonicMs ?? performance.now(),
    tabId: partial.tabId,
    page: partial.page,
    element: partial.element,
    frameRef: partial.frameRef,
    redactionApplied: partial.redactionApplied ?? [],
    meta: partial.meta ?? {},
  };

  await localEventPut(event);

  if (cfg.localOnly) {
    return event.eventId;
  }

  await outboxPut({
    eventId: event.eventId,
    payload: event,
    attempts: 0,
    nextAttemptAt: Date.now(),
    createdAt: Date.now(),
  });

  const count = await outboxCount();
  if (count >= OUTBOX_BATCH_COUNT || Date.now() - lastFlushAt > 10_000) {
    void flushOutbox();
  }
  return event.eventId;
}

export async function flushOutbox(): Promise<void> {
  const cfg = await loadConfig();
  if (cfg.localOnly || !cfg.apiKey || !cfg.deviceId) {
    logger.debug("outbox flush skipped — localOnly or unregistered");
    return;
  }

  const ready = await outboxGetReady(200);
  if (!ready.length) return;

  // Pack batches under size cap
  const events: ActivityEvent[] = [];
  let bytes = 0;
  for (const row of ready) {
    const ev = row.payload as ActivityEvent;
    const size = JSON.stringify(ev).length;
    if (events.length && bytes + size > OUTBOX_MAX_BYTES) break;
    events.push(ev);
    bytes += size;
  }
  if (!events.length) return;

  const batch = {
    batchId: newId(),
    deviceId: cfg.deviceId,
    sentAt: new Date().toISOString(),
    events,
  };

  try {
    const res = await fetch(`${cfg.apiBaseUrl}/v1/events:batch`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify(batch),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = (await res.json()) as {
      accepted: string[];
      rejected: Array<{ id: string; reason: string }>;
    };
    await outboxRemove(body.accepted ?? []);
    const rejectedIds = new Set((body.rejected ?? []).map((r) => r.id));
    for (const row of ready) {
      if ((body.accepted ?? []).includes(row.eventId)) continue;
      if (!events.some((e) => e.eventId === row.eventId)) continue;
      const attempts = row.attempts + 1;
      if (attempts >= OUTBOX_MAX_ATTEMPTS) {
        await deadLetterPut({
          ...row,
          attempts,
          lastError: rejectedIds.has(row.eventId)
            ? (body.rejected.find((r) => r.id === row.eventId)?.reason ?? "rejected")
            : "max_attempts",
        });
      } else {
        await outboxUpdate({
          ...row,
          attempts,
          nextAttemptAt: Date.now() + nextBackoffMs(attempts),
        });
      }
    }
    lastFlushAt = Date.now();
    logger.info("outbox flushed", {
      accepted: body.accepted?.length ?? 0,
      rejected: body.rejected?.length ?? 0,
    });
  } catch (err) {
    logger.warn("outbox flush failed", err);
    for (const row of ready) {
      if (!events.some((e) => e.eventId === row.eventId)) continue;
      const attempts = row.attempts + 1;
      if (attempts >= OUTBOX_MAX_ATTEMPTS) {
        await deadLetterPut({ ...row, attempts, lastError: String(err) });
      } else {
        await outboxUpdate({
          ...row,
          attempts,
          nextAttemptAt: Date.now() + nextBackoffMs(attempts),
        });
      }
    }
  }
}

export function installOutboxAlarms(): void {
  chrome.alarms.create("outbox-flush", { periodInMinutes: 1 });
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === "outbox-flush") void flushOutbox();
  });

  // Reconnect flush
  if (typeof self !== "undefined") {
    self.addEventListener?.("online", () => void flushOutbox());
  }
}

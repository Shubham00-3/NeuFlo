import { describe, expect, it } from "vitest";
import {
  ActivityEvent,
  EventBatch,
  SCHEMA_VERSION,
} from "./events";
import { newId } from "./ids";

function makeEvent(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    eventId: newId(),
    schemaVersion: SCHEMA_VERSION,
    deviceId: newId(),
    sessionId: newId(),
    kind: "navigation" as const,
    tsClient: new Date().toISOString(),
    monotonicMs: 100,
    page: {
      url: "https://example.com/docs",
      origin: "https://example.com",
      title: "Docs",
      pathDepth: 1,
    },
    redactionApplied: [],
    meta: {},
    ...overrides,
  };
}

describe("ActivityEvent", () => {
  it("accepts a valid event", () => {
    const parsed = ActivityEvent.parse(makeEvent());
    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.kind).toBe("navigation");
  });

  it("rejects bad schemaVersion", () => {
    expect(() => ActivityEvent.parse(makeEvent({ schemaVersion: 99 }))).toThrow();
  });
});

describe("EventBatch", () => {
  it("accepts 1–200 events", () => {
    const batch = EventBatch.parse({
      batchId: newId(),
      deviceId: newId(),
      sentAt: new Date().toISOString(),
      events: [makeEvent()],
    });
    expect(batch.events).toHaveLength(1);
  });

  it("rejects empty events", () => {
    expect(() =>
      EventBatch.parse({
        batchId: newId(),
        deviceId: newId(),
        sentAt: new Date().toISOString(),
        events: [],
      }),
    ).toThrow();
  });

  it("rejects >200 events", () => {
    const events = Array.from({ length: 201 }, () => makeEvent());
    expect(() =>
      EventBatch.parse({
        batchId: newId(),
        deviceId: newId(),
        sentAt: new Date().toISOString(),
        events,
      }),
    ).toThrow();
  });

  it("rejects bad URLs in page context", () => {
    expect(() =>
      ActivityEvent.parse(
        makeEvent({
          page: {
            url: "not-a-url",
            origin: "x",
            title: "t",
            pathDepth: 0,
          },
        }),
      ),
    ).toThrow();
  });
});

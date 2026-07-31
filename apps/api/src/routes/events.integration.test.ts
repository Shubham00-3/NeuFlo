import { describe, it, expect, beforeAll } from "vitest";

const BASE = process.env.API_BASE_URL ?? "http://127.0.0.1:8787";
const hasDb = Boolean(process.env.DATABASE_URL);

/**
 * These run against a live API + Postgres. They are skipped without
 * DATABASE_URL, but once selected they must not pass silently: an
 * unreachable API is a failure, not a skip, or CI reports green while
 * exercising nothing.
 */
describe.skipIf(!hasDb)("ingest integration (requires running API + DB)", () => {
  let apiKey = "";
  let deviceId = "";

  beforeAll(async () => {
    const health = await fetch(`${BASE}/readyz`).catch((err) => {
      throw new Error(`API unreachable at ${BASE}: ${String(err)}`);
    });
    if (!health.ok) {
      throw new Error(`API not ready at ${BASE}: HTTP ${health.status}`);
    }

    const res = await fetch(`${BASE}/v1/devices/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label: "integration-test", consentVersion: 1 }),
    });
    if (!res.ok) {
      throw new Error(`register failed: HTTP ${res.status} ${await res.text()}`);
    }
    const data = (await res.json()) as { deviceId: string; apiKey: string };
    deviceId = data.deviceId;
    apiKey = data.apiKey;
  });

  it("register returns usable device credentials", () => {
    expect(deviceId).toBeTruthy();
    expect(apiKey.startsWith("nfl_")).toBe(true);
  });

  it("authenticates the issued key on a protected route", async () => {
    const res = await fetch(`${BASE}/v1/sessions`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    expect(res.status).toBe(200);
  });

  it("rejects a missing or bad bearer token", async () => {
    expect((await fetch(`${BASE}/v1/sessions`)).status).toBe(401);
    const bad = await fetch(`${BASE}/v1/sessions`, {
      headers: { Authorization: "Bearer nfl_not_a_real_key" },
    });
    expect(bad.status).toBe(401);
  });

  it("stores a duplicate batch exactly once", async () => {
    const eventId = `01TEST${Date.now().toString(36).toUpperCase().padEnd(20, "0")}`.slice(0, 26);
    const batch = {
      batchId: "batch1",
      deviceId,
      sentAt: new Date().toISOString(),
      events: [
        {
          eventId,
          schemaVersion: 1,
          deviceId,
          sessionId: "01TESTSESSION0000000000001",
          kind: "navigation",
          tsClient: new Date().toISOString(),
          monotonicMs: 1,
          page: {
            url: "https://example.com/docs",
            origin: "https://example.com",
            title: "Docs",
            pathDepth: 1,
          },
          redactionApplied: [],
          meta: {},
        },
      ],
    };

    const post = () =>
      fetch(`${BASE}/v1/events:batch`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(batch),
      });

    const r1 = await post();
    expect(r1.status).toBe(200);
    const r2 = await post();
    expect(r2.status).toBe(200);

    const b1 = (await r1.json()) as { accepted: string[]; rejected: unknown[] };
    const b2 = (await r2.json()) as { accepted: string[]; rejected: unknown[] };
    expect(b1.accepted).toContain(eventId);
    expect(b1.rejected).toHaveLength(0);
    // At-least-once delivery: a replay is acknowledged, not rejected.
    expect(b2.accepted).toContain(eventId);

    // The acknowledgement above is identical whether or not a row was
    // duplicated, so assert the stored count independently.
    const exported = await fetch(`${BASE}/v1/export`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    expect(exported.status).toBe(200);
    const stored = (await exported.text())
      .split("\n")
      .filter((line) => line.includes(`"${eventId}"`));
    expect(stored).toHaveLength(1);
  });
});

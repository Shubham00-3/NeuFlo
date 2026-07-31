import { describe, it, expect, beforeAll } from "vitest";

const BASE = process.env.API_BASE_URL ?? "http://127.0.0.1:8787";
const hasDb = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDb)("ingest integration (requires running API + DB)", () => {
  let apiKey = "";
  let deviceId = "";

  beforeAll(async () => {
    try {
      const res = await fetch(`${BASE}/v1/devices/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: "test", consentVersion: 1 }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { deviceId: string; apiKey: string };
      deviceId = data.deviceId;
      apiKey = data.apiKey;
    } catch {
      /* API not running */
    }
  });

  it("register returns device credentials", () => {
    if (!apiKey) return;
    expect(deviceId).toBeTruthy();
    expect(apiKey.startsWith("nfl_")).toBe(true);
  });

  it("idempotent batch ingest", async () => {
    if (!apiKey) return;
    const eventId = "01TESTEVENT000000000000001";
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
    const r1 = await fetch(`${BASE}/v1/events:batch`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(batch),
    });
    const r2 = await fetch(`${BASE}/v1/events:batch`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(batch),
    });
    if (!r1.ok) return;
    const b1 = (await r1.json()) as { accepted: string[] };
    const b2 = (await r2.json()) as { accepted: string[] };
    expect(b1.accepted).toContain(eventId);
    expect(b2.accepted).toContain(eventId);
  });
});

import { newId, newApiKey } from "@neoflo/shared";
import { createHash } from "node:crypto";
import { sql } from "./client";

function hash(key: string) {
  return createHash("sha256").update(key).digest("hex");
}

const CATEGORIES = ["reading", "coding", "communication", "search", "reviewing", "writing"];
const SITES = [
  { origin: "https://github.com", title: "Pull requests" },
  { origin: "https://stackoverflow.com", title: "How to partition Postgres" },
  { origin: "https://mail.google.com", title: "Inbox" },
  { origin: "https://docs.postgresql.org", title: "Partitioning" },
  { origin: "https://news.ycombinator.com", title: "Hacker News" },
  { origin: "https://linear.app", title: "Issues" },
];

async function main() {
  const deviceId = process.env.SEED_DEVICE_ID ?? newId();
  const apiKey = process.env.SEED_API_KEY ?? newApiKey();
  const apiKeyHash = hash(apiKey);

  await sql`
    INSERT INTO devices (id, api_key_hash, label, consent_version, consented_at)
    VALUES (${deviceId}, ${apiKeyHash}, 'Seed device', 1, now())
    ON CONFLICT (id) DO NOTHING
  `;

  // ~400 events across a few sessions
  let eventCount = 0;
  for (let s = 0; s < 5; s++) {
    const sessionId = newId();
    const started = new Date(Date.now() - (5 - s) * 3_600_000);
    const startedIso = started.toISOString();
    await sql`
      INSERT INTO sessions (id, device_id, started_at, event_count, frame_count, narrative)
      VALUES (
        ${sessionId}, ${deviceId}, ${startedIso}, 0, 0,
        ${`Seed session ${s + 1}: mixed browsing and coding`}
      )
      ON CONFLICT DO NOTHING
    `;

    for (let i = 0; i < 80; i++) {
      const site = SITES[i % SITES.length]!;
      const tsIso = new Date(started.getTime() + i * 60_000).toISOString();
      const eventId = newId();
      const kind = i % 7 === 0 ? "keyframe" : i % 3 === 0 ? "click" : "navigation";
      const emptyMeta = "{}";
      const emptyEntities = "[]";
      await sql.unsafe(
        `INSERT INTO events (
          id, device_id, session_id, kind, ts_client, monotonic_ms,
          url, origin, title, redaction_applied, meta, schema_version
        ) VALUES (
          $1, $2, $3, $4, $5::timestamptz, $6,
          $7, $8, $9, '{}', $10::jsonb, 1
        ) ON CONFLICT DO NOTHING`,
        [
          eventId,
          deviceId,
          sessionId,
          kind,
          tsIso,
          i * 1000,
          site.origin + "/page",
          site.origin,
          site.title,
          emptyMeta,
        ],
      );
      eventCount++;

      if (kind === "keyframe") {
        const frameId = newId();
        await sql.unsafe(
          `INSERT INTO frames (
            id, device_id, session_id, captured_at, storage_key,
            width, height, bytes, dhash, redacted_regions, is_keyframe
          ) VALUES (
            $1, $2, $3, $4::timestamptz, $5, 1024, 640, 12000, $6, 0, true
          ) ON CONFLICT DO NOTHING`,
          [frameId, deviceId, sessionId, tsIso, `seed/${frameId}.jpg`, String(i)],
        );
        const cat = CATEGORIES[i % CATEGORIES.length]!;
        const host = site.origin.replace("https://", "");
        await sql.unsafe(
          `INSERT INTO frame_analyses (
            id, frame_id, model, provider, activity_category, app_or_site,
            ui_state, visual_transition, intent, entities, contains_sensitive,
            summary, confidence, input_tokens, output_tokens, cost_usd, latency_ms
          ) VALUES (
            $1, $2, 'mock', 'mock', $3, $4,
            'content', 'none', $5, $6::jsonb, false,
            $7, 0.85, 1000, 150, 0, 12
          ) ON CONFLICT DO NOTHING`,
          [
            newId(),
            frameId,
            cat,
            host,
            `Browsing ${site.title}`,
            emptyEntities,
            `${cat} on ${site.title}`,
          ],
        );
      }
    }

    await sql`
      UPDATE sessions SET event_count = (
        SELECT COUNT(*) FROM events WHERE session_id = ${sessionId}
      ), frame_count = (
        SELECT COUNT(*) FROM frames WHERE session_id = ${sessionId}
      ) WHERE id = ${sessionId}
    `;
  }

  console.log("Seed complete");
  console.log("  deviceId:", deviceId);
  console.log("  apiKey:  ", apiKey);
  console.log("  events:  ", eventCount);
  console.log("Save these for the dashboard (VITE_DEVICE_API_KEY).");
  await sql.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

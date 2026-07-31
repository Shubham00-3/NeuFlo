/**
 * Enrichment worker: claim jobs with SKIP LOCKED, concurrency 4.
 */
import { claimJob, completeJob, failJob } from "./queue";
import { enrichFrame } from "./enrich";
import { sql } from "../db/client";

const CONCURRENCY = 4;

async function handleJob(job: Awaited<ReturnType<typeof claimJob>>): Promise<void> {
  if (!job) return;
  try {
    if (job.kind === "analyze_frame") {
      await enrichFrame(job.payload as { frameId: string; deviceId: string; sessionId: string });
    } else if (job.kind === "rollup_session") {
      await rollupSession(job.payload as { sessionId: string; deviceId: string });
    } else if (job.kind === "purge") {
      await purgeExpired(job.payload as { deviceId?: string });
    } else if (job.kind === "daily_rollup") {
      await dailyRollup(job.payload as { deviceId: string });
    } else {
      throw new Error(`unknown_job_kind:${job.kind}`);
    }
    await completeJob(job.id);
  } catch (err) {
    console.error("[worker] job failed", job.id, err);
    await failJob(job.id, String(err), job.attempts);
  }
}

async function rollupSession(payload: { sessionId: string; deviceId: string }) {
  const analyses = await sql`
    SELECT fa.summary, fa.activity_category, fa.app_or_site
    FROM frame_analyses fa
    JOIN frames f ON f.id = fa.frame_id
    WHERE f.session_id = ${payload.sessionId} AND f.device_id = ${payload.deviceId}
    ORDER BY fa.created_at ASC
    LIMIT 50
  `;
  const parts = (analyses as Array<{ summary?: string; activity_category?: string }>).map(
    (a) => a.summary ?? a.activity_category ?? "",
  );
  const narrative =
    parts.length > 0
      ? `Session covered: ${parts.slice(0, 8).join("; ")}`.slice(0, 2000)
      : "No analyses for this session.";
  await sql`
    UPDATE sessions SET narrative = ${narrative}, ended_at = COALESCE(ended_at, now())
    WHERE id = ${payload.sessionId} AND device_id = ${payload.deviceId}
  `;
}

async function purgeExpired(payload: { deviceId?: string }) {
  if (payload.deviceId) {
    await sql`
      DELETE FROM events e
      USING devices d
      WHERE e.device_id = d.id AND d.id = ${payload.deviceId}
        AND e.ts_client < now() - (d.retention_days || ' days')::interval
    `;
  } else {
    await sql`
      DELETE FROM events e
      USING devices d
      WHERE e.device_id = d.id
        AND e.ts_client < now() - (d.retention_days || ' days')::interval
    `;
  }
}

async function dailyRollup(payload: { deviceId: string }) {
  const day = new Date().toISOString().slice(0, 10);
  const breakdown = await sql`
    SELECT fa.activity_category AS category, COUNT(*)::int AS n
    FROM frame_analyses fa
    JOIN frames f ON f.id = fa.frame_id
    WHERE f.device_id = ${payload.deviceId}
      AND fa.created_at::date = ${day}::date
    GROUP BY fa.activity_category
  `;
  const topSites = await sql`
    SELECT origin, COUNT(*)::int AS n FROM events
    WHERE device_id = ${payload.deviceId} AND ts_client::date = ${day}::date AND origin IS NOT NULL
    GROUP BY origin ORDER BY n DESC LIMIT 10
  `;
  const costs = await sql`
    SELECT COALESCE(SUM(input_tokens),0)::int AS tokens_in,
           COALESCE(SUM(output_tokens),0)::int AS tokens_out,
           COALESCE(SUM(cost_usd),0)::float AS cost_usd,
           COUNT(*)::int AS frames_sent
    FROM frame_analyses fa
    JOIN frames f ON f.id = fa.frame_id
    WHERE f.device_id = ${payload.deviceId} AND fa.created_at::date = ${day}::date
  `;
  const c = costs[0] as {
    tokens_in: number;
    tokens_out: number;
    cost_usd: number;
    frames_sent: number;
  };
  const breakdownJson = JSON.stringify(breakdown);
  const topSitesJson = JSON.stringify(topSites);
  await sql`
    INSERT INTO daily_rollups (
      device_id, day, breakdown, top_sites, frames_captured, frames_sent,
      tokens_in, tokens_out, cost_usd
    ) VALUES (
      ${payload.deviceId}, ${day}::date, ${breakdownJson}::jsonb, ${topSitesJson}::jsonb,
      ${c.frames_sent}, ${c.frames_sent}, ${c.tokens_in}, ${c.tokens_out}, ${c.cost_usd}
    )
    ON CONFLICT (device_id, day) DO UPDATE SET
      breakdown = EXCLUDED.breakdown,
      top_sites = EXCLUDED.top_sites,
      frames_sent = EXCLUDED.frames_sent,
      tokens_in = EXCLUDED.tokens_in,
      tokens_out = EXCLUDED.tokens_out,
      cost_usd = EXCLUDED.cost_usd
  `;
}

async function loop() {
  console.log("[worker] started, concurrency", CONCURRENCY);
  // periodic purge job seed
  setInterval(
    () => {
      void sql`
      INSERT INTO jobs (kind, payload)
      SELECT 'purge', '{}'::jsonb
      WHERE NOT EXISTS (
        SELECT 1 FROM jobs WHERE kind = 'purge' AND status = 'pending'
      )
    `.catch(() => undefined);
    },
    60 * 60 * 1000,
  );

  for (;;) {
    const claims = await Promise.all(Array.from({ length: CONCURRENCY }, () => claimJob()));
    const jobs = claims.filter(Boolean);
    if (!jobs.length) {
      await new Promise((r) => setTimeout(r, 1000));
      continue;
    }
    await Promise.all(jobs.map((j) => handleJob(j)));
  }
}

loop().catch((err) => {
  console.error(err);
  process.exit(1);
});

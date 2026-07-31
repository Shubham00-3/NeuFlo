import { newId } from "@neoflo/shared";
import { createVisionProvider } from "@neoflo/vision";
import { env } from "../env";
import { sql } from "../db/client";
import { getObjectBytes } from "../services/storage";

export async function enrichFrame(payload: {
  frameId: string;
  deviceId: string;
  sessionId: string;
}): Promise<void> {
  // Daily cost guard
  const spend = await sql`
    SELECT COALESCE(SUM(cost_usd), 0)::float AS spent
    FROM frame_analyses fa
    JOIN frames f ON f.id = fa.frame_id
    WHERE f.device_id = ${payload.deviceId}
      AND fa.created_at >= date_trunc('day', now())
  `;
  const spent = Number((spend[0] as { spent: number })?.spent ?? 0);
  if (spent >= env.VISION_DAILY_USD_CAP) {
    console.warn("[worker] daily USD cap reached — skipping analysis", payload.frameId);
    return;
  }

  const frameRows = await sql`
    SELECT id, storage_key, captured_at FROM frames
    WHERE id = ${payload.frameId} AND device_id = ${payload.deviceId}
    LIMIT 1
  `;
  const frame = frameRows[0] as { id: string; storage_key: string; captured_at: Date } | undefined;
  if (!frame) throw new Error("frame_not_found");

  const bytes = await getObjectBytes(frame.storage_key);
  const base64Jpeg = bytes.toString("base64");

  // Context envelope from recent events
  const recent = await sql`
    SELECT kind, url, title FROM events
    WHERE session_id = ${payload.sessionId}
    ORDER BY monotonic_ms DESC LIMIT 5
  `;
  const prev = await sql`
    SELECT fa.activity_category FROM frame_analyses fa
    JOIN frames f ON f.id = fa.frame_id
    WHERE f.session_id = ${payload.sessionId}
    ORDER BY fa.created_at DESC LIMIT 1
  `;

  const provider = createVisionProvider(env);
  const result = await provider.analyzeKeyframes({
    frames: [{ base64Jpeg, capturedAt: String(frame.captured_at) }],
    context: {
      url: (recent[0] as { url?: string } | undefined)?.url,
      title: (recent[0] as { title?: string } | undefined)?.title,
      recentKinds: (recent as unknown as Array<{ kind: string }>).map((r) => r.kind).reverse(),
      previousCategory: (prev[0] as { activity_category?: string } | undefined)?.activity_category,
    },
  });

  const a = result.analysis;
  if (a.containsSensitive) {
    // Do not store detailed analysis of sensitive content
    a.summary = "Sensitive content detected — details withheld";
    a.intent = "sensitive";
    a.entities = [];
  }

  const analysisId = newId();
  const entitiesJson = JSON.stringify(a.entities);
  await sql`
    INSERT INTO frame_analyses (
      id, frame_id, model, provider, activity_category, app_or_site, ui_state,
      visual_transition, intent, entities, contains_sensitive, summary, confidence,
      input_tokens, output_tokens, cost_usd, latency_ms
    ) VALUES (
      ${analysisId}, ${payload.frameId}, ${result.model}, ${result.provider},
      ${a.activityCategory}, ${a.appOrSite}, ${a.uiState}, ${a.visualTransition},
      ${a.intent}, ${entitiesJson}::jsonb, ${a.containsSensitive}, ${a.summary},
      ${a.confidence}, ${result.inputTokens}, ${result.outputTokens},
      ${result.costUsd}, ${result.latencyMs}
    )
  `;
}

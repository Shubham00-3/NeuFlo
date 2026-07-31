import type { FastifyPluginAsync } from "fastify";
import { sql } from "../db/client";

export const exportRoutes: FastifyPluginAsync = async (app) => {
  app.get("/v1/export", async (req, reply) => {
    if (!req.device) return reply.code(401).send({ error: "unauthorized" });
    const deviceId = req.device.id;
    const events = await sql`SELECT * FROM events WHERE device_id = ${deviceId} ORDER BY ts_client`;
    const frames = await sql`SELECT * FROM frames WHERE device_id = ${deviceId}`;
    const analyses = await sql`
      SELECT fa.* FROM frame_analyses fa
      JOIN frames f ON f.id = fa.frame_id
      WHERE f.device_id = ${deviceId}
    `;
    const lines = [
      JSON.stringify({ type: "manifest", deviceId, exportedAt: new Date().toISOString() }),
      ...events.map((e) => JSON.stringify({ type: "event", data: e })),
      ...frames.map((f) => JSON.stringify({ type: "frame", data: f })),
      ...analyses.map((a) => JSON.stringify({ type: "analysis", data: a })),
    ];
    reply.header("Content-Type", "application/x-ndjson");
    reply.header("Content-Disposition", 'attachment; filename="neoflo-export.ndjson"');
    return lines.join("\n");
  });

  app.delete("/v1/device/data", async (req, reply) => {
    if (!req.device) return reply.code(401).send({ error: "unauthorized" });
    const deviceId = req.device.id;
    const purgeDetail = JSON.stringify({ at: new Date().toISOString() });
    await sql`
      INSERT INTO audit_log (device_id, action, detail)
      VALUES (${deviceId}, 'purged', ${purgeDetail}::jsonb)
    `;
    // Cascade from devices would wipe all — keep device row but clear data
    await sql`DELETE FROM events WHERE device_id = ${deviceId}`;
    const frameKeys = await sql`SELECT storage_key FROM frames WHERE device_id = ${deviceId}`;
    await sql`DELETE FROM frames WHERE device_id = ${deviceId}`;
    await sql`DELETE FROM sessions WHERE device_id = ${deviceId}`;
    await sql`DELETE FROM daily_rollups WHERE device_id = ${deviceId}`;
    const { deleteFrameObject } = await import("../services/storage");
    for (const row of frameKeys as unknown as Array<{ storage_key: string }>) {
      try {
        await deleteFrameObject(row.storage_key);
      } catch {
        /* best effort */
      }
    }
    return { ok: true };
  });
};

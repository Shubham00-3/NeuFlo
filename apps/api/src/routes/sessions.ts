import type { FastifyPluginAsync } from "fastify";
import { sql } from "../db/client";

export const sessionRoutes: FastifyPluginAsync = async (app) => {
  app.get("/v1/sessions", async (req, reply) => {
    if (!req.device) return reply.code(401).send({ error: "unauthorized" });
    const q = req.query as { cursor?: string; limit?: string };
    const limit = Math.min(100, Number(q.limit ?? 20));
    const rows = q.cursor
      ? await sql`
          SELECT id, device_id, started_at, ended_at, event_count, frame_count, narrative
          FROM sessions WHERE device_id = ${req.device.id} AND started_at < ${q.cursor}
          ORDER BY started_at DESC LIMIT ${limit}
        `
      : await sql`
          SELECT id, device_id, started_at, ended_at, event_count, frame_count, narrative
          FROM sessions WHERE device_id = ${req.device.id}
          ORDER BY started_at DESC LIMIT ${limit}
        `;
    return { sessions: rows };
  });

  app.get("/v1/sessions/:id/timeline", async (req, reply) => {
    if (!req.device) return reply.code(401).send({ error: "unauthorized" });
    const { id } = req.params as { id: string };
    const session = await sql`
      SELECT id FROM sessions WHERE id = ${id} AND device_id = ${req.device.id} LIMIT 1
    `;
    if (!session[0]) return reply.code(404).send({ error: "not_found" });

    const eventRows = await sql`
      SELECT e.*, fa.activity_category, fa.summary, fa.intent, fa.app_or_site, fa.confidence
      FROM events e
      LEFT JOIN frames f ON f.id = e.frame_id
      LEFT JOIN frame_analyses fa ON fa.frame_id = f.id
      WHERE e.session_id = ${id} AND e.device_id = ${req.device.id}
      ORDER BY e.monotonic_ms ASC
      LIMIT 500
    `;
    return { sessionId: id, events: eventRows };
  });
};

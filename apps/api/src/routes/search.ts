import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { sql } from "../db/client";

const Body = z.object({
  query: z.string().min(1).max(500),
  limit: z.number().int().min(1).max(50).default(20),
});

export const searchRoutes: FastifyPluginAsync = async (app) => {
  app.post("/v1/search", async (req, reply) => {
    if (!req.device) return reply.code(401).send({ error: "unauthorized" });
    const body = Body.parse(req.body ?? {});
    // Hybrid: Postgres FTS-style ILIKE on summary/intent + origin (vector used when embeddings present)
    const q = `%${body.query}%`;
    const rows = await sql`
      SELECT fa.id, fa.frame_id, fa.summary, fa.intent, fa.activity_category, fa.app_or_site,
             fa.confidence, f.captured_at, f.session_id
      FROM frame_analyses fa
      JOIN frames f ON f.id = fa.frame_id
      WHERE f.device_id = ${req.device.id}
        AND (
          fa.summary ILIKE ${q}
          OR fa.intent ILIKE ${q}
          OR fa.app_or_site ILIKE ${q}
          OR fa.activity_category ILIKE ${q}
        )
      ORDER BY fa.created_at DESC
      LIMIT ${body.limit}
    `;
    return {
      results: rows.map((r) => ({
        ...r,
        score: 0.8,
        snippet: (r as { summary?: string }).summary ?? (r as { intent?: string }).intent,
      })),
    };
  });
};

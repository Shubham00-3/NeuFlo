import type { FastifyPluginAsync } from "fastify";
import { sql } from "../db/client";

export const usageRoutes: FastifyPluginAsync = async (app) => {
  app.get("/v1/usage", async (req, reply) => {
    if (!req.device) return reply.code(401).send({ error: "unauthorized" });
    const rollups = await sql`
      SELECT * FROM daily_rollups
      WHERE device_id = ${req.device.id}
      ORDER BY day DESC LIMIT 30
    `;
    const totals = await sql`
      SELECT
        COUNT(*)::int AS analyses,
        COALESCE(SUM(input_tokens),0)::int AS tokens_in,
        COALESCE(SUM(output_tokens),0)::int AS tokens_out,
        COALESCE(SUM(cost_usd),0)::float AS cost_usd
      FROM frame_analyses fa
      JOIN frames f ON f.id = fa.frame_id
      WHERE f.device_id = ${req.device.id}
    `;
    return { rollups, totals: totals[0] };
  });
};

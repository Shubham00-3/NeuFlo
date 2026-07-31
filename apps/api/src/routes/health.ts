import type { FastifyPluginAsync } from "fastify";
import { sql } from "../db/client";
import { ensureBucket } from "../services/storage";

export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get("/healthz", async () => ({ ok: true }));

  app.get("/readyz", async (_req, reply) => {
    try {
      await sql`SELECT 1`;
      await ensureBucket();
      return { ok: true, db: true, objectStore: true };
    } catch (err) {
      return reply.code(503).send({ ok: false, error: String(err) });
    }
  });
};

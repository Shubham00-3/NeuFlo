import type { FastifyPluginAsync } from "fastify";
import { ingestBatch } from "../services/ingest";

export const eventRoutes: FastifyPluginAsync = async (app) => {
  app.post("/v1/events:batch", async (req, reply) => {
    if (!req.device) return reply.code(401).send({ error: "unauthorized" });
    if (req.device.paused) return reply.code(403).send({ error: "device_paused" });
    const result = await ingestBatch(req.device.id, req.body);
    return result;
  });
};

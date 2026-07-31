import type { FastifyPluginAsync } from "fastify";
import { randomUUID } from "node:crypto";

export const loggingPlugin: FastifyPluginAsync = async (app) => {
  app.addHook("onRequest", async (req) => {
    req.headers["x-request-id"] ??= randomUUID();
  });

  app.addHook("onResponse", async (req, reply) => {
    req.log.info({
      reqId: req.headers["x-request-id"],
      method: req.method,
      url: req.url,
      status: reply.statusCode,
      deviceId: req.device?.id,
    });
  });
};

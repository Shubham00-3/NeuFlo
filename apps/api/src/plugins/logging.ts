import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import { randomUUID } from "node:crypto";

const loggingPluginImpl: FastifyPluginAsync = async (app) => {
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

export const loggingPlugin = fp(loggingPluginImpl, { name: "neoflo-logging" });

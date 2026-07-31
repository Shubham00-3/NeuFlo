import type { FastifyPluginAsync, FastifyRequest } from "fastify";
import fp from "fastify-plugin";
import { createHash, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "../db/client";
import { devices } from "../db/schema";

export interface AuthedDevice {
  id: string;
  retentionDays: number;
  paused: boolean;
}

declare module "fastify" {
  interface FastifyRequest {
    device?: AuthedDevice;
  }
}

export function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  try {
    const ba = Buffer.from(a, "hex");
    const bb = Buffer.from(b, "hex");
    if (ba.length !== bb.length) return false;
    return timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}

// fastify-plugin breaks encapsulation so the preHandler hook and the `device`
// decorator attach to the root context. Registered as a plain plugin they would
// live in their own child context, the sibling route plugins would never run the
// hook, and every authenticated route would see `req.device === undefined`.
const authPluginImpl: FastifyPluginAsync = async (app) => {
  app.decorateRequest("device", undefined);

  app.addHook("preHandler", async (req: FastifyRequest, reply) => {
    const path = req.url.split("?")[0] ?? "";
    if (
      path === "/healthz" ||
      path === "/readyz" ||
      path === "/v1/devices/register" ||
      path.startsWith("/docs")
    ) {
      return;
    }
    if (!path.startsWith("/v1/")) return;

    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      return reply.code(401).send({ error: "missing_bearer" });
    }
    const key = header.slice("Bearer ".length).trim();
    const digest = hashApiKey(key);
    const rows = await db.select().from(devices).where(eq(devices.apiKeyHash, digest)).limit(1);
    const device = rows[0];
    if (!device || !safeEqualHex(device.apiKeyHash, digest)) {
      return reply.code(401).send({ error: "invalid_api_key" });
    }
    req.device = {
      id: device.id,
      retentionDays: device.retentionDays,
      paused: device.paused,
    };
  });
};

export const authPlugin = fp(authPluginImpl, { name: "neoflo-auth" });

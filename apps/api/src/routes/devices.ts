import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { newId, newApiKey } from "@neoflo/shared";
import { sql } from "../db/client";
import { hashApiKey } from "../plugins/auth";

const RegisterBody = z.object({
  label: z.string().optional(),
  userAgent: z.string().optional(),
  consentVersion: z.number().int().default(1),
});

export const deviceRoutes: FastifyPluginAsync = async (app) => {
  app.post("/v1/devices/register", async (req, reply) => {
    const body = RegisterBody.parse(req.body ?? {});
    const deviceId = newId();
    const apiKey = newApiKey();
    const apiKeyHash = hashApiKey(apiKey);
    const now = new Date().toISOString();
    await sql`
      INSERT INTO devices (id, api_key_hash, label, user_agent, consent_version, consented_at)
      VALUES (${deviceId}, ${apiKeyHash}, ${body.label ?? null}, ${body.userAgent ?? null},
              ${body.consentVersion}, ${now})
    `;
    const detail = JSON.stringify({ consentVersion: body.consentVersion });
    await sql`
      INSERT INTO audit_log (device_id, action, detail)
      VALUES (${deviceId}, 'consent_granted', ${detail}::jsonb)
    `;
    return reply.code(201).send({ deviceId, apiKey });
  });
};

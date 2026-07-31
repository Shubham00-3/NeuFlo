import type { FastifyPluginAsync } from "fastify";
import { FRAME_MAX_BYTES, isJpegMagic, newId } from "@neoflo/shared";
import { sql } from "../db/client";
import { putFrameObject } from "../services/storage";
import { ensureSession } from "../services/ingest";

export const frameRoutes: FastifyPluginAsync = async (app) => {
  app.post("/v1/frames", async (req, reply) => {
    if (!req.device) return reply.code(401).send({ error: "unauthorized" });
    if (req.device.paused) return reply.code(403).send({ error: "device_paused" });

    const file = await req.file();
    if (!file) return reply.code(400).send({ error: "missing_file" });

    const chunks: Buffer[] = [];
    let total = 0;
    for await (const chunk of file.file) {
      total += chunk.length;
      if (total > FRAME_MAX_BYTES) {
        return reply.code(413).send({ error: "frame_too_large" });
      }
      chunks.push(Buffer.from(chunk));
    }
    const buf = Buffer.concat(chunks);
    if (!isJpegMagic(new Uint8Array(buf.buffer, buf.byteOffset, Math.min(3, buf.length)))) {
      return reply.code(415).send({ error: "not_jpeg" });
    }

    let meta: {
      sessionId: string;
      width: number;
      height: number;
      dhash: string;
      redactedRegions?: number;
      capturedAt?: string;
    };
    try {
      const fields = file.fields as Record<string, { value?: string } | undefined>;
      const raw = fields.meta?.value ?? "{}";
      meta = JSON.parse(raw) as typeof meta;
    } catch {
      return reply.code(400).send({ error: "bad_meta" });
    }

    const frameId = newId();
    const storageKey = `${req.device.id}/${meta.sessionId}/${frameId}.jpg`;
    const capturedAt = meta.capturedAt
      ? new Date(meta.capturedAt).toISOString()
      : new Date().toISOString();
    await ensureSession(req.device.id, meta.sessionId, new Date(capturedAt));
    await putFrameObject(storageKey, buf);
    await sql`
      INSERT INTO frames (
        id, device_id, session_id, captured_at, storage_key, width, height, bytes, dhash, redacted_regions, is_keyframe
      ) VALUES (
        ${frameId}, ${req.device.id}, ${meta.sessionId}, ${capturedAt}, ${storageKey},
        ${meta.width}, ${meta.height}, ${buf.length}, ${meta.dhash},
        ${meta.redactedRegions ?? 0}, true
      )
    `;
    await sql`
      UPDATE sessions SET frame_count = frame_count + 1 WHERE id = ${meta.sessionId}
    `;
    const jobPayload = JSON.stringify({
      frameId,
      deviceId: req.device.id,
      sessionId: meta.sessionId,
    });
    await sql`
      INSERT INTO jobs (kind, payload) VALUES (
        'analyze_frame',
        ${jobPayload}::jsonb
      )
    `;

    return {
      frameId,
      storageKey,
      width: meta.width,
      height: meta.height,
      bytes: buf.length,
      dhash: meta.dhash,
      isKeyframe: true,
    };
  });

  app.get("/v1/frames/:id/url", async (req, reply) => {
    if (!req.device) return reply.code(401).send({ error: "unauthorized" });
    const { id } = req.params as { id: string };
    const rows = await sql`
      SELECT storage_key FROM frames WHERE id = ${id} AND device_id = ${req.device.id} LIMIT 1
    `;
    const row = rows[0] as { storage_key: string } | undefined;
    if (!row) return reply.code(404).send({ error: "not_found" });
    const { presignGet } = await import("../services/storage");
    const url = await presignGet(row.storage_key);
    return { url };
  });
};

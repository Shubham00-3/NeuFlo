import { z } from "zod";

/** Metadata returned after a successful frame upload. */
export const FrameUploadResponse = z.object({
  frameId: z.string(),
  storageKey: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  bytes: z.number().int().nonnegative(),
  dhash: z.string(),
  isKeyframe: z.boolean(),
});
export type FrameUploadResponse = z.infer<typeof FrameUploadResponse>;

/** Max JPEG size accepted by the API (bytes). */
export const FRAME_MAX_BYTES = 2 * 1024 * 1024;

/** JPEG magic bytes (SOI). */
export const JPEG_MAGIC = new Uint8Array([0xff, 0xd8, 0xff]);

/**
 * Returns true if the buffer starts with JPEG SOI markers.
 * Used server-side instead of trusting Content-Type.
 */
export function isJpegMagic(buf: Uint8Array): boolean {
  if (buf.length < 3) return false;
  return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
}

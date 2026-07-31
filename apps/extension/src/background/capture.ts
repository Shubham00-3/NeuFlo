/**
 * Mode A: captureVisibleTab + OffscreenCanvas downscale in the service worker.
 * OffscreenCanvas + createImageBitmap ARE available in the SW — we do not need
 * the offscreen document for Mode A. Only Mode B (getDisplayMedia) needs it.
 */
import { logger } from "../lib/logger";
import { bumpSkip, loadState, saveState } from "./state";
import { shouldCapture, type Trigger } from "./scheduler";
import { computeDhashFromBitmap } from "../lib/dhash";
import { isKeyframe } from "./scheduler";

const MAX_LONG_EDGE = 1024;

export interface CaptureResult {
  ok: boolean;
  reason?: string;
  blob?: Blob;
  width?: number;
  height?: number;
  dhash?: bigint;
  isKeyframe?: boolean;
  redactedRegions?: number;
}

async function querySensitiveRects(
  tabId: number,
): Promise<{ rects: Array<{ x: number; y: number; w: number; h: number }>; ok: boolean }> {
  try {
    const res = await Promise.race([
      chrome.tabs.sendMessage(tabId, { type: "get_sensitive_rects" }) as Promise<{
        rects: Array<{ x: number; y: number; w: number; h: number }>;
        ok: boolean;
      }>,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 200)),
    ]);
    if (!res || !res.ok) return { rects: [], ok: false };
    return res;
  } catch {
    return { rects: [], ok: false };
  }
}

function scaleRects(
  rects: Array<{ x: number; y: number; w: number; h: number }>,
  scale: number,
  maxW: number,
  maxH: number,
) {
  return rects.map((r) => {
    const x = Math.max(0, Math.floor(r.x * scale) - 4);
    const y = Math.max(0, Math.floor(r.y * scale) - 4);
    const w = Math.min(maxW - x, Math.ceil(r.w * scale) + 8);
    const h = Math.min(maxH - y, Math.ceil(r.h * scale) + 8);
    return { x, y, w, h };
  });
}

export async function captureForTab(
  trigger: Trigger,
  tab: chrome.tabs.Tab,
): Promise<CaptureResult> {
  const decision = await shouldCapture(trigger, tab);
  if (!decision.capture) {
    await bumpSkip(decision.reason);
    return { ok: false, reason: decision.reason };
  }
  if (!tab.id || tab.windowId === undefined) {
    await bumpSkip("no_tab");
    return { ok: false, reason: "no_tab" };
  }

  let dataUrl: string;
  try {
    dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, {
      format: "jpeg",
      quality: 60,
    });
  } catch (err) {
    const msg = String(err);
    const reason = msg.includes("MAX_CAPTURE")
      ? "rate_limited"
      : msg.includes("cannot be captured") || msg.includes("activeTab")
        ? "not_capturable"
        : "capture_error";
    logger.warn("captureVisibleTab failed", { reason, msg });
    await bumpSkip(reason);
    return { ok: false, reason };
  }

  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const bitmap = await createImageBitmap(blob);

  let w = bitmap.width;
  let h = bitmap.height;
  const long = Math.max(w, h);
  const scale = long > MAX_LONG_EDGE ? MAX_LONG_EDGE / long : 1;
  w = Math.max(1, Math.round(w * scale));
  h = Math.max(1, Math.round(h * scale));

  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return { ok: false, reason: "no_canvas" };
  }
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  // Fail-closed: if sensitive-rect query fails, skip the frame entirely.
  const sens = await querySensitiveRects(tab.id);
  if (!sens.ok) {
    await bumpSkip("scanner_timeout");
    return { ok: false, reason: "scanner_timeout" };
  }

  const scaled = scaleRects(sens.rects, scale, w, h);
  ctx.fillStyle = "#000";
  for (const r of scaled) {
    ctx.fillRect(r.x, r.y, r.w, r.h);
  }

  const redactedBitmap = canvas.transferToImageBitmap
    ? await createImageBitmap(canvas)
    : null;

  // dHash from redacted pixels
  const imageData = ctx.getImageData(0, 0, w, h);
  const dhash = computeDhashFromImageData(imageData);

  const state = await loadState();
  const prev = state.lastDhash ? BigInt(state.lastDhash) : null;
  const key = isKeyframe(dhash, prev);

  await saveState({
    lastCaptureAt: Date.now(),
    framesCaptured: state.framesCaptured + 1,
    lastDhash: key ? dhash.toString() : state.lastDhash,
    framesDeduped: state.framesDeduped + (key ? 0 : 1),
    framesSent: state.framesSent + (key ? 1 : 0),
  });

  if (!key) {
    redactedBitmap?.close();
    return { ok: true, reason: "deduped", dhash, isKeyframe: false, redactedRegions: scaled.length };
  }

  const outBlob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.6 });
  redactedBitmap?.close();

  return {
    ok: true,
    blob: outBlob,
    width: w,
    height: h,
    dhash,
    isKeyframe: true,
    redactedRegions: scaled.length,
  };
}

function computeDhashFromImageData(imageData: ImageData): bigint {
  // Prefer dedicated module; inline fallback uses same algorithm
  return computeDhashFromBitmap(imageData);
}

/** Public entry used by tabs/idle handlers. */
export async function tryCaptureActive(trigger: Trigger): Promise<CaptureResult> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return { ok: false, reason: "no_active_tab" };
  return captureForTab(trigger, tab);
}

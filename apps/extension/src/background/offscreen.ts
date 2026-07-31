/**
 * Mode B only: ensure a single offscreen document for getDisplayMedia.
 * Guard creation with getContexts before createDocument; handle already-exists race.
 */

import { logger } from "../lib/logger";

export async function ensureOffscreenDocument(): Promise<void> {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT" as chrome.runtime.ContextType],
  });
  if (contexts.length > 0) return;

  try {
    await chrome.offscreen.createDocument({
      url: "offscreen.html",
      reasons: ["USER_MEDIA" as chrome.offscreen.Reason],
      justification: "Capture display media stream for Mode B continuous frame sampling",
    });
    logger.info("offscreen document created");
  } catch (err) {
    const msg = String(err);
    if (msg.includes("already") || msg.includes("Only a single")) {
      logger.debug("offscreen already exists");
      return;
    }
    throw err;
  }
}

export async function closeOffscreenDocument(): Promise<void> {
  try {
    await chrome.offscreen.closeDocument();
  } catch {
    /* none */
  }
}

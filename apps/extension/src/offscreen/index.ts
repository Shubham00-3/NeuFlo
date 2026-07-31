/**
 * Offscreen document for Mode B (getDisplayMedia + canvas).
 * Triggered by user gesture from options/popup; stream handed here.
 */
import { startDisplayCapture, stopDisplayCapture, grabFrame } from "./media";

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === "offscreen_start_capture") {
    startDisplayCapture()
      .then(() => sendResponse({ ok: true }))
      .catch((e) => sendResponse({ ok: false, error: String(e) }));
    return true;
  }
  if (msg?.type === "offscreen_stop_capture") {
    stopDisplayCapture();
    sendResponse({ ok: true });
    return false;
  }
  if (msg?.type === "offscreen_grab_frame") {
    grabFrame()
      .then(async (bmp) => {
        if (!bmp) {
          sendResponse({ ok: false });
          return;
        }
        // Caller processes via transfer in a fuller pipeline; ack only here.
        bmp.close();
        sendResponse({ ok: true });
      })
      .catch((e) => sendResponse({ ok: false, error: String(e) }));
    return true;
  }
  return false;
});

console.log("[neoflo] offscreen document ready");

export {};

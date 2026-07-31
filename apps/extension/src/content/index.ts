/**
 * Content script: DOM signals + SPA router + sensitive-rect scanner.
 */
import { ResilientPort } from "../lib/messaging";
import { logger } from "../lib/logger";
import { installSpaRouter } from "./spa-router";
import { installSignals } from "./signals";
import { scanSensitiveRects } from "./sensitive-scanner";

const port = new ResilientPort("neoflo-content");

port.post({
  type: "content_ready",
  payload: { href: location.href, title: document.title },
});

const unsubSpa = installSpaRouter((url) => {
  port.post({
    type: "dom_signal",
    payload: { kind: "spa_route_change", href: url, title: document.title },
  });
});

const unsubSignals = installSignals((msg) => port.post(msg));

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === "get_sensitive_rects") {
    try {
      const rects = scanSensitiveRects();
      sendResponse({ rects, ok: true });
    } catch {
      sendResponse({ rects: [], ok: false });
    }
    return true;
  }
  return false;
});

logger.debug("content script signals armed", { href: location.href });

window.addEventListener("pagehide", () => {
  unsubSpa();
  unsubSignals();
  port.dispose();
});

export {};

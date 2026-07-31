import { logger } from "../lib/logger";
import { tryCaptureActive } from "./capture";
import type { Trigger } from "./scheduler";

export function installTabListeners(
  onSignal?: (kind: string, meta?: Record<string, unknown>) => void,
  onCapture: (trigger: Trigger) => Promise<unknown> = tryCaptureActive,
): void {
  chrome.tabs.onActivated.addListener(async () => {
    onSignal?.("tab_switch");
    await onCapture("tab_activated");
  });

  chrome.tabs.onUpdated.addListener(async (_tabId, info, tab) => {
    if (info.status === "complete" && tab.active) {
      onSignal?.("navigation", { url: tab.url });
      await onCapture("navigation_committed");
    }
  });

  chrome.tabs.onCreated.addListener((tab) => {
    onSignal?.("tab_open", { tabId: tab.id });
  });

  chrome.tabs.onRemoved.addListener((tabId) => {
    onSignal?.("tab_close", { tabId });
  });

  chrome.downloads?.onCreated?.addListener((item) => {
    onSignal?.("download", { id: item.id });
    logger.debug("download start", { id: item.id });
  });
}

// Note: no `captureFromTrigger` helper here on purpose. It existed, was unused,
// and called tryCaptureActive directly — i.e. it captured without uploading.
// Capture entry points must go through index.ts's captureAndUpload.

/**
 * Service worker orchestrator.
 * MV3: persist state; use chrome.alarms; Mode A uses SW OffscreenCanvas.
 */
import { logger } from "../lib/logger";
import { loadConfig } from "../lib/config";
import { installPortListeners, onDomMessage } from "./messaging";
import { installTabListeners } from "./tabs";
import { installIdleDetection } from "./idle";
import { tryCaptureActive } from "./capture";
import type { Trigger } from "./scheduler";

logger.info("service worker boot", { ts: new Date().toISOString() });

installPortListeners();
installTabListeners();
installIdleDetection();

const TRIGGER_MAP: Record<string, Trigger> = {
  click: "click",
  scroll_stop: "scroll_stop",
  spa_route_change: "spa_route_change",
  dom_mutation_burst: "dom_mutation_burst",
};

onDomMessage((msg) => {
  if (msg.type === "dom_signal") {
    const payload = msg.payload as { kind?: string } | undefined;
    const kind = payload?.kind;
    logger.debug("dom signal", payload);
    if (kind && TRIGGER_MAP[kind]) {
      void tryCaptureActive(TRIGGER_MAP[kind]!);
    }
  }
});

chrome.runtime.onInstalled.addListener(async (details) => {
  logger.info("onInstalled", { reason: details.reason });
  const cfg = await loadConfig();
  if (!cfg.consentGranted) {
    chrome.runtime.openOptionsPage();
  }
  try {
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (!tab.id || !tab.url || !/^https?:/i.test(tab.url)) continue;
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ["content.js"],
        });
      } catch {
        /* restricted */
      }
    }
  } catch (err) {
    logger.warn("content re-inject failed", err);
  }
});

chrome.runtime.onStartup.addListener(() => logger.info("onStartup"));

chrome.alarms.create("heartbeat", { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "heartbeat") {
    void tryCaptureActive("heartbeat");
  }
});

chrome.commands?.onCommand?.addListener(async (command) => {
  if (command === "toggle-pause") {
    const cfg = await loadConfig();
    await chrome.storage.local.set({ paused: !cfg.paused });
    logger.info("pause toggled", { paused: !cfg.paused });
  }
});

chrome.sidePanel?.setPanelBehavior?.({ openPanelOnActionClick: false }).catch(() => undefined);

export {};

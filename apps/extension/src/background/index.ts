/**
 * Service worker orchestrator.
 * MV3 gotcha: the SW dies after ~30s idle. Never hold critical state only in
 * module-scope variables — persist to chrome.storage.session / IndexedDB and
 * re-read at the top of every handler. Use chrome.alarms for periodic work.
 */
import { logger } from "../lib/logger";
import { loadConfig } from "../lib/config";

logger.info("service worker boot", { ts: new Date().toISOString() });

chrome.runtime.onInstalled.addListener(async (details) => {
  logger.info("onInstalled", { reason: details.reason });
  const cfg = await loadConfig();
  if (!cfg.consentGranted) {
    chrome.runtime.openOptionsPage();
  }
  // Inject content scripts into already-open tabs (MV3 does not auto-inject).
  try {
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (!tab.id || !tab.url) continue;
      if (!/^https?:/i.test(tab.url)) continue;
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ["content.js"],
        });
      } catch {
        // Restricted pages — skip quietly
      }
    }
  } catch (err) {
    logger.warn("content re-inject failed", err);
  }
});

chrome.runtime.onStartup.addListener(() => {
  logger.info("onStartup");
});

chrome.alarms.create("heartbeat", { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "heartbeat") {
    logger.debug("heartbeat tick");
  }
});

chrome.sidePanel?.setPanelBehavior?.({ openPanelOnActionClick: false }).catch(() => {
  /* older chrome */
});

export {};

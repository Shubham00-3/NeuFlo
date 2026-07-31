/**
 * Service worker orchestrator.
 * MV3: persist state; use chrome.alarms; Mode A uses SW OffscreenCanvas.
 */
import { logger } from "../lib/logger";
import { loadConfig, saveConfig } from "../lib/config";
import { installPortListeners, onDomMessage } from "./messaging";
import { installTabListeners } from "./tabs";
import { installIdleDetection } from "./idle";
import { tryCaptureActive } from "./capture";
import { enqueueEvent, flushOutbox, installOutboxAlarms } from "./outbox";
import { saveState, loadState } from "./state";
import { clearAllStores } from "../lib/idb";
import { registerDevice, uploadFrame } from "../lib/api-client";
import { newId, redactText, sanitizeUrl, SCHEMA_VERSION, type ActivityKind } from "@neoflo/shared";
import type { Trigger } from "./scheduler";

logger.info("service worker boot", { ts: new Date().toISOString() });

installPortListeners();
installTabListeners((kind) => {
  void emitKind(kind as ActivityKind);
}, captureAndUpload);
installIdleDetection((kind) => {
  void emitKind(kind);
}, captureAndUpload);
installOutboxAlarms();

const TRIGGER_MAP: Record<string, Trigger> = {
  click: "click",
  scroll_stop: "scroll_stop",
  spa_route_change: "spa_route_change",
  dom_mutation_burst: "dom_mutation_burst",
};

async function ensureSession(): Promise<string> {
  const s = await loadState();
  if (s.sessionId) return s.sessionId;
  const sessionId = newId();
  await saveState({ sessionId });
  return sessionId;
}

async function emitKind(kind: ActivityKind, meta: Record<string, unknown> = {}): Promise<void> {
  const cfg = await loadConfig();
  if (!cfg.consentGranted) return;
  const sessionId = await ensureSession();
  await enqueueEvent({
    deviceId: cfg.deviceId ?? "local",
    sessionId,
    kind,
    meta,
  });
}

async function pageFromTab(tab?: chrome.tabs.Tab) {
  if (!tab?.url) return undefined;
  const scrubbed = sanitizeUrl(tab.url);
  const title = redactText(tab.title ?? "").text.slice(0, 300);
  try {
    const u = new URL(scrubbed.text);
    return {
      url: scrubbed.text,
      origin: u.origin,
      title,
      pathDepth: u.pathname.split("/").filter(Boolean).length,
    };
  } catch {
    return undefined;
  }
}

async function captureAndUpload(trigger: Trigger): Promise<void> {
  const result = await tryCaptureActive(trigger);
  if (!result.ok || !result.isKeyframe || !result.blob) return;

  const cfg = await loadConfig();
  const sessionId = await ensureSession();
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    const uploaded = await uploadFrame(result.blob, {
      sessionId,
      width: result.width ?? 0,
      height: result.height ?? 0,
      dhash: result.dhash?.toString() ?? "0",
      redactedRegions: result.redactedRegions ?? 0,
      capturedAt: new Date().toISOString(),
    });
    await enqueueEvent({
      deviceId: cfg.deviceId ?? "local",
      sessionId,
      kind: "keyframe",
      frameRef: uploaded.frameId,
      page: await pageFromTab(tab),
      redactionApplied: (result.redactedRegions ?? 0) > 0 ? ["password_field"] : [],
      meta: { schemaVersion: SCHEMA_VERSION },
    });
  } catch (err) {
    logger.warn("frame upload failed", err);
  }
}

onDomMessage((msg) => {
  if (msg.type !== "dom_signal") return;
  const payload = msg.payload as {
    kind?: string;
    href?: string;
    title?: string;
    element?: unknown;
  };
  const kind = payload?.kind;
  if (!kind) return;

  void (async () => {
    const cfg = await loadConfig();
    if (!cfg.consentGranted) return;
    const sessionId = await ensureSession();
    const mapped =
      kind === "spa_route_change"
        ? "navigation"
        : kind === "dom_mutation_burst"
          ? undefined
          : (kind as ActivityKind);

    if (mapped && mapped !== ("dom_mutation_burst" as ActivityKind)) {
      const url = payload.href ? sanitizeUrl(payload.href) : null;
      const title = payload.title ? redactText(payload.title).text : "";
      let page;
      if (url) {
        try {
          const u = new URL(url.text);
          page = {
            url: url.text,
            origin: u.origin,
            title: title.slice(0, 300),
            pathDepth: u.pathname.split("/").filter(Boolean).length,
          };
        } catch {
          page = undefined;
        }
      }
      await enqueueEvent({
        deviceId: cfg.deviceId ?? "local",
        sessionId,
        kind: mapped,
        page,
        element: payload.element as never,
        redactionApplied: url?.applied ?? [],
      });
    }

    if (kind && TRIGGER_MAP[kind]) {
      await captureAndUpload(TRIGGER_MAP[kind]!);
    }
  })();
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === "consent_granted") {
    void (async () => {
      await saveState({ consentGranted: true });
      try {
        const cfg = await loadConfig();
        if (!cfg.deviceId || !cfg.apiKey) {
          await registerDevice();
        }
      } catch (err) {
        logger.warn("device register failed — will retry", err);
      }
      sendResponse({ ok: true });
    })();
    return true;
  }
  if (msg?.type === "panic_purge") {
    void (async () => {
      await clearAllStores();
      await saveState({
        sessionId: null,
        lastDhash: null,
        framesCaptured: 0,
        framesSent: 0,
        framesDeduped: 0,
        captureSkipped: {},
      });
      sendResponse({ ok: true });
    })();
    return true;
  }
  if (msg?.type === "flush_outbox") {
    void flushOutbox().then(() => sendResponse({ ok: true }));
    return true;
  }
  return false;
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
    void captureAndUpload("heartbeat");
    void flushOutbox();
  }
});

chrome.commands?.onCommand?.addListener(async (command) => {
  if (command === "toggle-pause") {
    const cfg = await loadConfig();
    await saveConfig({ paused: !cfg.paused });
    await saveState({ paused: !cfg.paused });
    await chrome.action.setBadgeText({ text: !cfg.paused ? "||" : "" });
    logger.info("pause toggled", { paused: !cfg.paused });
  }
});

chrome.sidePanel?.setPanelBehavior?.({ openPanelOnActionClick: false }).catch(() => undefined);

export {};

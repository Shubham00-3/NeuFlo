/**
 * Central question: should we capture RIGHT NOW?
 * Answered from persisted state only — the SW may have just cold-started.
 */
import {
  MIN_INTERVAL_MS,
  isBlocked,
  isCapturableUrl,
  DEFAULT_BLOCKLIST,
} from "@neoflo/shared";
import { loadState } from "./state";
import { captureBucket } from "../lib/hash";

export type Trigger =
  | "navigation_committed"
  | "spa_route_change"
  | "tab_activated"
  | "click"
  | "scroll_stop"
  | "dom_mutation_burst"
  | "idle_end"
  | "heartbeat"
  | "manual";

export interface Decision {
  capture: boolean;
  reason: string;
}

export async function shouldCapture(
  trigger: Trigger,
  tab: chrome.tabs.Tab,
): Promise<Decision> {
  const s = await loadState();
  if (!s.consentGranted) return { capture: false, reason: "no_consent" };
  if (s.paused) return { capture: false, reason: "paused" };
  if (s.isIdle && trigger !== "idle_end") return { capture: false, reason: "idle" };
  if (tab.incognito) return { capture: false, reason: "incognito" };
  if (!isCapturableUrl(tab.url)) return { capture: false, reason: "unsupported_scheme" };
  const blocklist = s.blocklist.length ? s.blocklist : DEFAULT_BLOCKLIST;
  if (tab.url && isBlocked(tab.url, blocklist)) return { capture: false, reason: "blocklisted" };
  if (!captureBucket.tryTake()) return { capture: false, reason: "rate_limited" };
  const since = Date.now() - s.lastCaptureAt;
  if (since < MIN_INTERVAL_MS && trigger !== "navigation_committed") {
    return { capture: false, reason: "min_interval" };
  }
  return { capture: true, reason: trigger };
}

/** Hamming distance threshold lives with dHash; re-export decision helper name. */
export function isKeyframe(current: bigint, previous: bigint | null, threshold = 8): boolean {
  if (previous === null) return true;
  return hamming64(current, previous) >= threshold;
}

export function hamming64(a: bigint, b: bigint): number {
  let x = a ^ b;
  let count = 0;
  while (x > 0n) {
    x &= x - 1n;
    count++;
  }
  return count;
}

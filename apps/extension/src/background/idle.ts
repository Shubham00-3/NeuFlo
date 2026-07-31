import { IDLE_DETECT_SECS } from "@neoflo/shared";
import { saveState } from "./state";
import { tryCaptureActive } from "./capture";
import { logger } from "../lib/logger";

export function installIdleDetection(
  onSignal?: (kind: "idle_start" | "idle_end") => void,
  onCapture: (trigger: "idle_end") => Promise<unknown> = tryCaptureActive,
): void {
  try {
    chrome.idle.setDetectionInterval(IDLE_DETECT_SECS);
  } catch {
    /* permission */
  }

  chrome.idle.onStateChanged.addListener(async (state) => {
    if (state === "idle" || state === "locked") {
      await saveState({ isIdle: true });
      onSignal?.("idle_start");
      logger.info("idle start");
    } else if (state === "active") {
      await saveState({ isIdle: false });
      onSignal?.("idle_end");
      logger.info("idle end");
      await onCapture("idle_end");
    }
  });
}

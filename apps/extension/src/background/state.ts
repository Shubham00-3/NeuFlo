/**
 * Scheduler/session state — always loaded from storage, never trusted in SW RAM alone.
 */

export interface CaptureState {
  consentGranted: boolean;
  paused: boolean;
  isIdle: boolean;
  lastCaptureAt: number;
  lastDhash: string | null;
  sessionId: string | null;
  blocklist: string[];
  localOnly: boolean;
  captureMode: "A" | "B";
  framesCaptured: number;
  framesSent: number;
  framesDeduped: number;
  captureSkipped: Record<string, number>;
}

const DEFAULTS: CaptureState = {
  consentGranted: false,
  paused: false,
  isIdle: false,
  lastCaptureAt: 0,
  lastDhash: null,
  sessionId: null,
  blocklist: [],
  localOnly: false,
  captureMode: "A",
  framesCaptured: 0,
  framesSent: 0,
  framesDeduped: 0,
  captureSkipped: {},
};

export async function loadState(): Promise<CaptureState> {
  const local = await chrome.storage.local.get([
    "consentGranted",
    "paused",
    "blocklist",
    "localOnly",
    "captureMode",
    "framesCaptured",
    "framesSent",
    "framesDeduped",
    "captureSkipped",
  ]);
  const session = await chrome.storage.session.get([
    "isIdle",
    "lastCaptureAt",
    "lastDhash",
    "sessionId",
  ]);
  return {
    ...DEFAULTS,
    ...local,
    ...session,
  } as CaptureState;
}

export async function saveState(partial: Partial<CaptureState>): Promise<void> {
  const localKeys = [
    "consentGranted",
    "paused",
    "blocklist",
    "localOnly",
    "captureMode",
    "framesCaptured",
    "framesSent",
    "framesDeduped",
    "captureSkipped",
  ] as const;
  const sessionKeys = ["isIdle", "lastCaptureAt", "lastDhash", "sessionId"] as const;

  const localPatch: Record<string, unknown> = {};
  const sessionPatch: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(partial)) {
    if ((localKeys as readonly string[]).includes(k)) localPatch[k] = v;
    if ((sessionKeys as readonly string[]).includes(k)) sessionPatch[k] = v;
  }
  if (Object.keys(localPatch).length) await chrome.storage.local.set(localPatch);
  if (Object.keys(sessionPatch).length) await chrome.storage.session.set(sessionPatch);
}

export async function bumpSkip(reason: string): Promise<void> {
  const s = await loadState();
  const captureSkipped = { ...s.captureSkipped, [reason]: (s.captureSkipped[reason] ?? 0) + 1 };
  await saveState({ captureSkipped });
}

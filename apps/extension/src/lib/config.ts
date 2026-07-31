/** Extension runtime config (not secrets — API key lives server-side). */

export const DEFAULT_API_BASE = "http://localhost:8787";

export interface ExtensionConfig {
  apiBaseUrl: string;
  captureMode: "A" | "B";
  localOnly: boolean;
  paused: boolean;
  consentGranted: boolean;
  consentVersion: number;
  retentionDays: number;
  blocklist: string[];
  deviceId: string | null;
  apiKey: string | null;
}

export const DEFAULT_CONFIG: ExtensionConfig = {
  apiBaseUrl: DEFAULT_API_BASE,
  captureMode: "A",
  localOnly: false,
  paused: false,
  consentGranted: false,
  consentVersion: 0,
  retentionDays: 30,
  blocklist: [],
  deviceId: null,
  apiKey: null,
};

export async function loadConfig(): Promise<ExtensionConfig> {
  const stored = await chrome.storage.local.get(Object.keys(DEFAULT_CONFIG));
  return { ...DEFAULT_CONFIG, ...stored } as ExtensionConfig;
}

export async function saveConfig(partial: Partial<ExtensionConfig>): Promise<void> {
  await chrome.storage.local.set(partial);
}

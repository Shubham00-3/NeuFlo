import { loadConfig } from "./config";
import { newId } from "@neoflo/shared";

export async function registerDevice(): Promise<{ deviceId: string; apiKey: string }> {
  const cfg = await loadConfig();
  const res = await fetch(`${cfg.apiBaseUrl}/v1/devices/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      label: "NeoFlo Lens",
      userAgent: navigator.userAgent,
      consentVersion: cfg.consentVersion,
    }),
  });
  if (!res.ok) throw new Error(`register failed: ${res.status}`);
  const data = (await res.json()) as { deviceId: string; apiKey: string };
  await chrome.storage.local.set({
    deviceId: data.deviceId,
    apiKey: data.apiKey,
  });
  return data;
}

export async function uploadFrame(
  blob: Blob,
  meta: {
    sessionId: string;
    width: number;
    height: number;
    dhash: string;
    redactedRegions: number;
    capturedAt: string;
  },
): Promise<{ frameId: string; storageKey: string }> {
  const cfg = await loadConfig();
  if (cfg.localOnly || !cfg.apiKey) {
    return { frameId: newId(), storageKey: `local/${newId()}.jpg` };
  }
  const form = new FormData();
  form.append("file", blob, "frame.jpg");
  form.append("meta", JSON.stringify(meta));
  const res = await fetch(`${cfg.apiBaseUrl}/v1/frames`, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.apiKey}` },
    body: form,
  });
  if (!res.ok) throw new Error(`frame upload failed: ${res.status}`);
  return res.json() as Promise<{ frameId: string; storageKey: string }>;
}

export async function askAgent(question: string): Promise<Response> {
  const cfg = await loadConfig();
  return fetch(`${cfg.apiBaseUrl}/v1/agent/ask`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cfg.apiKey}`,
    },
    body: JSON.stringify({ question }),
  });
}

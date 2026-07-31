import React, { useState } from "react";
import { DEFAULT_BLOCKLIST } from "@neoflo/shared";
import { saveConfig, type ExtensionConfig } from "../../lib/config";

interface Props {
  cfg: ExtensionConfig;
  onChange: () => void;
}

export function Privacy({ cfg, onChange }: Props) {
  const [blocklistText, setBlocklistText] = useState(
    (cfg.blocklist.length ? cfg.blocklist : DEFAULT_BLOCKLIST).join("\n"),
  );
  const [confirmPurge, setConfirmPurge] = useState("");

  async function saveBlocklist() {
    const blocklist = blocklistText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    await saveConfig({ blocklist });
    onChange();
  }

  async function togglePause() {
    await saveConfig({ paused: !cfg.paused });
    onChange();
  }

  async function toggleLocalOnly() {
    await saveConfig({ localOnly: !cfg.localOnly });
    onChange();
  }

  async function panicPurge() {
    if (confirmPurge !== "DELETE") return;
    try {
      if (cfg.apiKey && cfg.apiBaseUrl) {
        await fetch(`${cfg.apiBaseUrl}/v1/device/data`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${cfg.apiKey}` },
        });
      }
    } catch {
      /* remote may be down — still clear local */
    }
    await chrome.storage.local.clear();
    await chrome.storage.session.clear();
    // IndexedDB cleared in outbox module if present
    chrome.runtime.sendMessage({ type: "panic_purge" }).catch(() => undefined);
    setConfirmPurge("");
    onChange();
  }

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-neo-border bg-neo-panel p-4 space-y-3">
        <h2 className="text-sm font-medium">Controls</h2>
        <div className="flex flex-wrap gap-2">
          <button
            className="rounded-md border border-neo-border px-3 py-1.5 text-xs"
            onClick={() => void togglePause()}
          >
            {cfg.paused ? "Resume capture" : "Pause capture"} (Alt+Shift+P)
          </button>
          <button
            className="rounded-md border border-neo-border px-3 py-1.5 text-xs"
            onClick={() => void toggleLocalOnly()}
          >
            Local-only: {cfg.localOnly ? "ON" : "OFF"}
          </button>
        </div>
        <p className="text-xs text-neo-muted">
          Local-only captures and stores on-device only — nothing is uploaded and no model runs.
        </p>
      </section>

      <section className="rounded-lg border border-neo-border bg-neo-panel p-4 space-y-3">
        <h2 className="text-sm font-medium">Domain blocklist</h2>
        <p className="text-xs text-neo-muted">
          One pattern per line. Supports wildcards. Defaults deny banking, health, auth, and password managers.
        </p>
        <textarea
          className="w-full h-40 rounded-md bg-neo-bg border border-neo-border p-2 text-xs font-mono"
          value={blocklistText}
          onChange={(e) => setBlocklistText(e.target.value)}
        />
        <button
          className="rounded-md bg-neo-accent px-3 py-1.5 text-xs"
          onClick={() => void saveBlocklist()}
        >
          Save blocklist
        </button>
      </section>

      <section className="rounded-lg border border-neo-danger/40 bg-neo-panel p-4 space-y-3">
        <h2 className="text-sm font-medium text-neo-danger">Panic purge</h2>
        <p className="text-xs text-neo-muted">
          Deletes all remote data for this device, then clears local storage and IndexedDB. Type DELETE to confirm.
        </p>
        <input
          className="w-full rounded-md bg-neo-bg border border-neo-border px-2 py-1.5 text-xs"
          value={confirmPurge}
          onChange={(e) => setConfirmPurge(e.target.value)}
          placeholder="DELETE"
        />
        <button
          disabled={confirmPurge !== "DELETE"}
          className="rounded-md bg-neo-danger px-3 py-1.5 text-xs disabled:opacity-40"
          onClick={() => void panicPurge()}
        >
          Purge everything
        </button>
      </section>
    </div>
  );
}

import React, { useState } from "react";
import { saveConfig, type ExtensionConfig } from "../../lib/config";

interface Props {
  cfg: ExtensionConfig;
  onChange: () => void;
}

export function Retention({ cfg, onChange }: Props) {
  const [days, setDays] = useState(cfg.retentionDays);

  async function save() {
    const retentionDays = Math.min(365, Math.max(1, days));
    await saveConfig({ retentionDays });
    onChange();
  }

  async function exportAll() {
    if (!cfg.apiKey || !cfg.apiBaseUrl) return;
    const res = await fetch(`${cfg.apiBaseUrl}/v1/export`, {
      headers: { Authorization: `Bearer ${cfg.apiKey}` },
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `neoflo-export-${new Date().toISOString().slice(0, 10)}.ndjson`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="rounded-lg border border-neo-border bg-neo-panel p-4 space-y-3">
      <h2 className="text-sm font-medium">Retention</h2>
      <p className="text-xs text-neo-muted">
        Data older than this is hard-deleted (events, frames, analyses). Default 30 days.
      </p>
      <label className="flex items-center gap-2 text-sm">
        Days
        <input
          type="number"
          min={1}
          max={365}
          className="w-24 rounded-md bg-neo-bg border border-neo-border px-2 py-1 text-sm"
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
        />
      </label>
      <div className="flex gap-2">
        <button className="rounded-md bg-neo-accent px-3 py-1.5 text-xs" onClick={() => void save()}>
          Save
        </button>
        <button
          className="rounded-md border border-neo-border px-3 py-1.5 text-xs"
          onClick={() => void exportAll()}
        >
          Export everything (NDJSON)
        </button>
      </div>
    </section>
  );
}

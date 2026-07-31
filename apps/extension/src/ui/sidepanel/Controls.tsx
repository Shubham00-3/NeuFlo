import React, { useEffect, useState } from "react";
import { loadConfig, saveConfig, type ExtensionConfig } from "../../lib/config";

export function Controls() {
  const [cfg, setCfg] = useState<ExtensionConfig | null>(null);

  useEffect(() => {
    void loadConfig().then(setCfg);
  }, []);

  if (!cfg) return null;

  async function togglePause() {
    const paused = !cfg!.paused;
    await saveConfig({ paused });
    setCfg({ ...cfg!, paused });
  }

  async function toggleLocal() {
    const localOnly = !cfg!.localOnly;
    await saveConfig({ localOnly });
    setCfg({ ...cfg!, localOnly });
  }

  return (
    <div className="flex gap-2 px-3 py-2 border-b border-neo-border">
      <button
        className="text-[11px] rounded border border-neo-border px-2 py-1"
        onClick={() => void togglePause()}
      >
        {cfg.paused ? "Resume" : "Pause"}
      </button>
      <button
        className="text-[11px] rounded border border-neo-border px-2 py-1"
        onClick={() => void toggleLocal()}
      >
        Local-only: {cfg.localOnly ? "ON" : "OFF"}
      </button>
      <span className="text-[11px] text-neo-muted self-center ml-auto">Mode {cfg.captureMode}</span>
    </div>
  );
}

import React, { useEffect, useState } from "react";
import { loadConfig, type ExtensionConfig } from "../../lib/config";

export function App() {
  const [cfg, setCfg] = useState<ExtensionConfig | null>(null);

  useEffect(() => {
    void loadConfig().then(setCfg);
  }, []);

  if (!cfg) {
    return <div className="p-4 text-sm text-neo-muted">Loading…</div>;
  }

  const active = cfg.consentGranted && !cfg.paused;

  return (
    <div className="w-80 p-4 space-y-3">
      <header className="flex items-center justify-between">
        <h1 className="text-sm font-semibold tracking-tight">NeoFlo Lens</h1>
        <span
          className={`chip ${active ? "text-neo-ok border-green-900" : "text-neo-muted"}`}
        >
          {cfg.consentGranted ? (cfg.paused ? "Paused" : "Active") : "Inactive — consent required"}
        </span>
      </header>
      <p className="text-xs text-neo-muted leading-relaxed">
        Visual activity agent. Mode {cfg.captureMode}
        {cfg.localOnly ? " · local-only" : ""}.
      </p>
      <div className="flex gap-2">
        <button
          className="flex-1 rounded-md bg-neo-accent px-3 py-1.5 text-xs font-medium"
          onClick={() => chrome.runtime.openOptionsPage()}
        >
          Settings
        </button>
        <button
          className="flex-1 rounded-md border border-neo-border px-3 py-1.5 text-xs"
          onClick={() => chrome.sidePanel.open({ windowId: chrome.windows.WINDOW_ID_CURRENT }).catch(() => undefined)}
        >
          Side panel
        </button>
      </div>
    </div>
  );
}

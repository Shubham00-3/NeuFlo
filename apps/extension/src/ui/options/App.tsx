import React, { useEffect, useState } from "react";
import { CURRENT_CONSENT_VERSION } from "@neoflo/shared";
import { loadConfig, type ExtensionConfig } from "../../lib/config";
import { Consent } from "./Consent";
import { Privacy } from "./Privacy";
import { Retention } from "./Retention";
import { Usage } from "./Usage";

type Tab = "consent" | "privacy" | "retention" | "usage";

export function App() {
  const [cfg, setCfg] = useState<ExtensionConfig | null>(null);
  const [tab, setTab] = useState<Tab>("consent");

  async function refresh() {
    const c = await loadConfig();
    setCfg(c);
    if (c.consentGranted && c.consentVersion === CURRENT_CONSENT_VERSION) {
      setTab((t) => (t === "consent" ? "privacy" : t));
    } else {
      setTab("consent");
    }
  }

  useEffect(() => {
    void refresh();
    const hash = location.hash.replace("#", "");
    if (hash === "consent" || hash === "privacy" || hash === "retention" || hash === "usage") {
      setTab(hash);
    }
  }, []);

  if (!cfg) {
    return <div className="p-8 text-neo-muted">Loading…</div>;
  }

  const consented = cfg.consentGranted && cfg.consentVersion === CURRENT_CONSENT_VERSION;

  return (
    <div className="min-h-screen bg-neo-bg text-slate-100">
      <div className="mx-auto max-w-2xl p-8 space-y-6">
        <header>
          <h1 className="text-2xl font-semibold">NeoFlo Lens</h1>
          <p className="text-sm text-neo-muted mt-1">Privacy-first visual activity agent</p>
        </header>

        {consented && (
          <nav className="flex gap-2 border-b border-neo-border pb-2">
            {(
              [
                ["privacy", "Privacy"],
                ["retention", "Retention"],
                ["usage", "Usage"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                className={`px-3 py-1.5 text-sm rounded-md ${
                  tab === id ? "bg-neo-panel border border-neo-border" : "text-neo-muted"
                }`}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </nav>
        )}

        {!consented || tab === "consent" ? (
          <Consent onGranted={() => void refresh()} />
        ) : null}
        {consented && tab === "privacy" ? <Privacy cfg={cfg} onChange={() => void refresh()} /> : null}
        {consented && tab === "retention" ? (
          <Retention cfg={cfg} onChange={() => void refresh()} />
        ) : null}
        {consented && tab === "usage" ? <Usage /> : null}
      </div>
    </div>
  );
}

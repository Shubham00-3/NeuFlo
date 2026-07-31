import React, { useState } from "react";
import { CURRENT_CONSENT_VERSION } from "@neoflo/shared";
import { saveConfig } from "../../lib/config";

interface Props {
  onGranted: () => void;
}

export function Consent({ onGranted }: Props) {
  const [busy, setBusy] = useState(false);

  async function accept() {
    setBusy(true);
    await saveConfig({
      consentGranted: true,
      consentVersion: CURRENT_CONSENT_VERSION,
    });
    await chrome.storage.local.set({
      consentGranted: true,
      consentVersion: CURRENT_CONSENT_VERSION,
      consentedAt: new Date().toISOString(),
    });
    // Notify SW
    chrome.runtime.sendMessage({ type: "consent_granted" }).catch(() => undefined);
    setBusy(false);
    onGranted();
  }

  return (
    <section className="rounded-lg border border-neo-border bg-neo-panel p-6 space-y-4">
      <h2 className="text-lg font-semibold">Consent required</h2>
      <p className="text-sm text-slate-300 leading-relaxed">
        NeoFlo Lens is a <strong>self-quantification</strong> tool. It captures screenshots of your
        active browser tab and DOM activity signals so a vision model can describe what you were
        doing. Nothing is captured until you accept.
      </p>
      <div className="grid gap-3 text-sm">
        <div className="rounded-md border border-neo-border p-3">
          <h3 className="font-medium text-slate-100 mb-1">What is captured</h3>
          <ul className="list-disc list-inside text-neo-muted space-y-0.5">
            <li>JPEG frames of the visible tab on semantic triggers (not fixed 1 fps)</li>
            <li>Navigation, click, scroll-stop, focus, tab switch, idle events</li>
            <li>Sanitized URL, title, and element descriptors (never keystrokes or clipboard text)</li>
          </ul>
        </div>
        <div className="rounded-md border border-neo-border p-3">
          <h3 className="font-medium text-slate-100 mb-1">What is redacted</h3>
          <ul className="list-disc list-inside text-neo-muted space-y-0.5">
            <li>Password, card, OTP, and payment iframes black-boxed on-device before upload</li>
            <li>Emails, phones, cards, JWTs, API keys scrubbed from titles and labels</li>
            <li>Banking, health, auth, and password-manager domains blocked by default</li>
            <li>Incognito windows and chrome:// pages never captured</li>
          </ul>
        </div>
        <div className="rounded-md border border-neo-border p-3">
          <h3 className="font-medium text-slate-100 mb-1">Where it goes & retention</h3>
          <ul className="list-disc list-inside text-neo-muted space-y-0.5">
            <li>Redacted frames and events go to your configured NeoFlo backend (or local-only mode)</li>
            <li>
              The Anthropic API key <strong className="text-slate-200">never ships in the extension</strong> —
              all model calls are backend-proxied
            </li>
            <li>Default retention 30 days; export everything or panic-purge anytime</li>
          </ul>
        </div>
      </div>
      <button
        disabled={busy}
        onClick={() => void accept()}
        className="w-full rounded-md bg-neo-accent px-4 py-2.5 text-sm font-medium disabled:opacity-50"
      >
        {busy ? "Saving…" : "I understand — start NeoFlo Lens"}
      </button>
      <p className="text-xs text-neo-muted">
        Consent version {CURRENT_CONSENT_VERSION}. You can revoke via Panic purge in Privacy settings.
      </p>
    </section>
  );
}

import React from "react";

export function App() {
  return (
    <div className="min-h-screen bg-neo-bg text-slate-100">
      <div className="mx-auto max-w-2xl p-8 space-y-6">
        <h1 className="text-2xl font-semibold">NeoFlo Lens</h1>
        <p className="text-neo-muted text-sm">
          Options shell. Consent, privacy, and retention controls land in later branches.
        </p>
        <section className="rounded-lg border border-neo-border bg-neo-panel p-4">
          <h2 className="text-sm font-medium mb-2">Getting started</h2>
          <ol className="list-decimal list-inside text-sm text-slate-300 space-y-1">
            <li>Grant consent on the Privacy tab (coming next).</li>
            <li>Pick capture Mode A (default) or opt into Mode B.</li>
            <li>Open the side panel for a live narration of your browsing.</li>
          </ol>
        </section>
      </div>
    </div>
  );
}

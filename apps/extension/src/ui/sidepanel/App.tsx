import React from "react";

export function App() {
  return (
    <div className="h-screen flex flex-col bg-neo-bg">
      <header className="border-b border-neo-border px-4 py-3">
        <h1 className="text-sm font-semibold">Live activity</h1>
        <p className="text-xs text-neo-muted">Waiting for capture pipeline…</p>
      </header>
      <main className="flex-1 overflow-auto p-4">
        <div className="text-sm text-neo-muted text-center mt-12">
          No events yet. Browse after granting consent.
        </div>
      </main>
    </div>
  );
}

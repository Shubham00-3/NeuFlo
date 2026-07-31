import React, { useState } from "react";
import { Timeline } from "./Timeline";
import { Filmstrip } from "./Filmstrip";
import { SearchPanel } from "./SearchPanel";
import { Heatmap } from "./Heatmap";
import { CostPanel } from "./CostPanel";
import { setApiKey } from "./api";

type View = "timeline" | "filmstrip" | "search" | "insights" | "cost";

export function App() {
  const [view, setView] = useState<View>("timeline");
  const [keyInput, setKeyInput] = useState(localStorage.getItem("neoflo_api_key") ?? "");

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 px-6 py-4 flex flex-wrap items-center gap-4 justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">NeoFlo Dashboard</h1>
          <p className="text-xs text-slate-400">Visual activity timeline · cost & efficiency</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            className="rounded-md bg-slate-900 border border-slate-700 px-2 py-1 text-xs w-64 font-mono"
            placeholder="Device API key"
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
          />
          <button
            className="text-xs rounded-md bg-blue-600 px-3 py-1.5"
            onClick={() => {
              setApiKey(keyInput);
              window.location.reload();
            }}
          >
            Save key
          </button>
        </div>
      </header>

      <nav className="px-6 py-3 flex gap-2 border-b border-slate-800 text-sm">
        {(
          [
            ["timeline", "Timeline"],
            ["filmstrip", "Filmstrip"],
            ["search", "Search"],
            ["insights", "Insights"],
            ["cost", "Cost & Efficiency"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setView(id)}
            className={`px-3 py-1.5 rounded-md ${
              view === id ? "bg-slate-800 border border-slate-700" : "text-slate-400"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      <main className="p-6 max-w-6xl mx-auto">
        {view === "timeline" && <Timeline />}
        {view === "filmstrip" && <Filmstrip />}
        {view === "search" && <SearchPanel />}
        {view === "insights" && <Heatmap />}
        {view === "cost" && <CostPanel />}
      </main>
    </div>
  );
}

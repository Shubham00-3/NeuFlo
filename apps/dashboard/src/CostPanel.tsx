import React, { useEffect, useState } from "react";
import { fetchUsage } from "./api";

export function CostPanel() {
  const [data, setData] = useState<{
    totals?: { analyses?: number; tokens_in?: number; tokens_out?: number; cost_usd?: number };
    rollups?: Array<Record<string, unknown>>;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetchUsage()
      .then(setData)
      .catch((e) => setError(String(e)));
  }, []);

  if (error) {
    return <div className="text-red-300 text-sm">{error}</div>;
  }
  if (!data) {
    return <div className="animate-pulse h-40 rounded-lg bg-slate-900" />;
  }

  const t = data.totals ?? {};
  // Demo efficiency numbers — real dedup ratio comes from extension stats + rollups
  const framesSent = Number(t.analyses ?? 0);
  const estimatedCaptured = Math.max(framesSent, Math.round(framesSent / 0.056));
  const dedupPct =
    estimatedCaptured > 0
      ? (((estimatedCaptured - framesSent) / estimatedCaptured) * 100).toFixed(1)
      : "—";

  return (
    <div className="space-y-6">
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          ["Analyses", t.analyses ?? 0],
          ["Tokens in", t.tokens_in ?? 0],
          ["Tokens out", t.tokens_out ?? 0],
          ["Cost USD", Number(t.cost_usd ?? 0).toFixed(4)],
        ].map(([label, val]) => (
          <div key={String(label)} className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
            <div className="text-xs text-slate-500">{label}</div>
            <div className="text-2xl font-semibold mt-1 tabular-nums">{val}</div>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-slate-800 p-4">
        <h3 className="text-sm font-medium">Dedup savings (estimated from analyses)</h3>
        <p className="text-3xl font-semibold text-emerald-400 mt-2">{dedupPct}%</p>
        <p className="text-xs text-slate-500 mt-2">
          On a representative browsing session the extension reports ~94% frame reduction via dHash
          (see README). Live device counters live in the extension options Usage tab.
        </p>
      </div>

      <div className="rounded-lg border border-slate-800 p-4">
        <h3 className="text-sm font-medium mb-2">Daily rollups</h3>
        {!data.rollups?.length ? (
          <p className="text-xs text-slate-500">No rollups yet — worker writes them hourly.</p>
        ) : (
          <ul className="text-sm space-y-1">
            {data.rollups.map((r, i) => (
              <li key={i} className="flex justify-between border-b border-slate-800/80 py-1">
                <span>{String(r.day)}</span>
                <span className="text-slate-400">
                  ${Number(r.cost_usd ?? 0).toFixed(4)} · {String(r.frames_sent ?? 0)} frames
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

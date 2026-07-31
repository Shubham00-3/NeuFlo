import React, { useState } from "react";
import { askAgent, search, type SearchHit } from "./api";

export function SearchPanel() {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);

  async function runSearch() {
    setBusy(true);
    try {
      const res = await search(q);
      setHits(res.results);
    } catch (e) {
      setHits([]);
      setAnswer(String(e));
    } finally {
      setBusy(false);
    }
  }

  async function runAsk() {
    setBusy(true);
    setAnswer("");
    try {
      await askAgent(q, (ev, data) => {
        if (ev === "token") {
          const t = (data as { text?: string }).text ?? "";
          setAnswer((a) => a + t);
        }
        if (ev === "result") {
          setAnswer((data as { answer?: string }).answer ?? JSON.stringify(data));
        }
      });
    } catch (e) {
      setAnswer(String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <input
          className="flex-1 rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-sm"
          placeholder='Search or ask: "what was I coding?"'
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && void runSearch()}
        />
        <button
          disabled={busy || !q}
          className="rounded-md bg-slate-800 border border-slate-700 px-3 py-2 text-sm disabled:opacity-40"
          onClick={() => void runSearch()}
        >
          Search
        </button>
        <button
          disabled={busy || !q}
          className="rounded-md bg-blue-600 px-3 py-2 text-sm disabled:opacity-40"
          onClick={() => void runAsk()}
        >
          Ask agent
        </button>
      </div>
      {answer && (
        <div className="rounded-lg border border-slate-800 bg-slate-900 p-4 text-sm whitespace-pre-wrap">
          {answer}
        </div>
      )}
      <ul className="space-y-2">
        {hits.map((h, i) => (
          <li key={i} className="rounded-md border border-slate-800 px-3 py-2 text-sm">
            <div className="text-slate-200">{h.snippet || h.summary || h.intent}</div>
            <div className="text-xs text-slate-500 mt-0.5">
              {h.app_or_site} · score {h.score ?? "—"}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

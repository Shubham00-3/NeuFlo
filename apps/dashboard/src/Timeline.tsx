import React, { useEffect, useState } from "react";
import { fetchSessions, fetchTimeline, type Session, type TimelineEvent } from "./api";

const CAT_COLOR: Record<string, string> = {
  coding: "bg-violet-900/60 text-violet-200",
  reading: "bg-sky-900/60 text-sky-200",
  communication: "bg-emerald-900/60 text-emerald-200",
  search: "bg-amber-900/60 text-amber-200",
  reviewing: "bg-fuchsia-900/60 text-fuchsia-200",
  writing: "bg-cyan-900/60 text-cyan-200",
};

export function Timeline() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      try {
        const { sessions: s } = await fetchSessions();
        setSessions(s);
        if (s[0]) {
          setSelected(s[0].id);
          const tl = await fetchTimeline(s[0].id);
          setEvents(tl.events);
        }
      } catch (e) {
        setError(String(e));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function pick(id: string) {
    setSelected(id);
    setLoading(true);
    try {
      const tl = await fetchTimeline(id);
      setEvents(tl.events);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-900/50 bg-red-950/30 p-4 text-sm text-red-200">
        {error}
        <p className="text-xs mt-2 text-red-300/80">
          Set a device API key from `pnpm seed` and ensure the API is running.
        </p>
      </div>
    );
  }

  if (loading && !sessions.length) {
    return <div className="animate-pulse h-40 rounded-lg bg-slate-900" />;
  }

  if (!sessions.length) {
    return (
      <div className="text-center text-slate-400 py-16 text-sm">
        No sessions yet. Install the extension, grant consent, and browse — or run{" "}
        <code className="text-slate-200">pnpm seed</code>.
      </div>
    );
  }

  return (
    <div className="grid md:grid-cols-[240px_1fr] gap-6">
      <aside className="space-y-2">
        <h2 className="text-xs uppercase tracking-wide text-slate-500 mb-2">Sessions</h2>
        {sessions.map((s) => (
          <button
            key={s.id}
            onClick={() => void pick(s.id)}
            className={`w-full text-left rounded-md border px-3 py-2 text-xs ${
              selected === s.id
                ? "border-blue-700 bg-slate-900"
                : "border-slate-800 bg-slate-950 hover:border-slate-700"
            }`}
          >
            <div className="font-medium truncate">
              {new Date(s.started_at).toLocaleString()}
            </div>
            <div className="text-slate-500 mt-0.5">
              {s.event_count} events · {s.frame_count} frames
            </div>
          </button>
        ))}
      </aside>
      <div className="space-y-2">
        {events.map((e) => (
          <div
            key={e.id}
            className="flex gap-3 items-start rounded-lg border border-slate-800 bg-slate-900/50 px-3 py-2"
          >
            <div className="text-xs text-slate-500 w-16 shrink-0 font-mono">
              {new Date(e.ts_client).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap gap-2 items-center">
                {e.activity_category && (
                  <span
                    className={`chip text-[10px] px-2 py-0.5 rounded-full ${
                      CAT_COLOR[e.activity_category] ?? "bg-slate-800 text-slate-300"
                    }`}
                  >
                    {e.activity_category}
                  </span>
                )}
                <span className="text-xs text-slate-400">{e.kind}</span>
                {e.app_or_site && (
                  <span className="text-xs text-slate-500">{e.app_or_site}</span>
                )}
              </div>
              <div className="text-sm mt-0.5 truncate">
                {e.intent || e.summary || e.title || e.url || "—"}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

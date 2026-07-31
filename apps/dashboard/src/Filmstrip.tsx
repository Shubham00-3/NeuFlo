import React, { useEffect, useState } from "react";
import { fetchSessions, fetchTimeline, type TimelineEvent } from "./api";

export function Filmstrip() {
  const [frames, setFrames] = useState<TimelineEvent[]>([]);
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    void (async () => {
      try {
        const { sessions } = await fetchSessions();
        if (!sessions[0]) return;
        const tl = await fetchTimeline(sessions[0].id);
        setFrames(tl.events.filter((e) => e.kind === "keyframe" || e.frame_id));
      } catch {
        /* empty */
      }
    })();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setIdx((i) => Math.min(frames.length - 1, i + 1));
      if (e.key === "ArrowLeft") setIdx((i) => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [frames.length]);

  if (!frames.length) {
    return <div className="text-slate-400 text-sm">No keyframes in the latest session.</div>;
  }

  const current = frames[idx]!;

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-800 bg-slate-900 p-6 min-h-[200px]">
        <div className="text-xs text-slate-500 mb-2">
          Frame {idx + 1} / {frames.length} · arrow keys to step
        </div>
        <div className="text-lg font-medium">{current.intent || current.summary || current.title}</div>
        <div className="text-sm text-slate-400 mt-1">
          {current.activity_category} · {current.app_or_site || current.origin}
        </div>
        <div className="mt-4 h-40 rounded-md bg-gradient-to-br from-slate-800 to-slate-900 flex items-center justify-center text-slate-500 text-xs">
          Redacted keyframe preview (storage-backed URL when object store is available)
        </div>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-2">
        {frames.map((f, i) => (
          <button
            key={f.id}
            onClick={() => setIdx(i)}
            className={`shrink-0 w-20 h-14 rounded border text-[10px] p-1 truncate ${
              i === idx ? "border-blue-500 bg-slate-800" : "border-slate-800 bg-slate-900"
            }`}
            title={f.summary ?? f.title}
          >
            {f.activity_category ?? f.kind}
          </button>
        ))}
      </div>
    </div>
  );
}

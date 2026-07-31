import React, { useEffect, useState } from "react";
import { loadState } from "../../background/state";

export function Usage() {
  const [stats, setStats] = useState({
    framesCaptured: 0,
    framesSent: 0,
    framesDeduped: 0,
    captureSkipped: {} as Record<string, number>,
  });

  useEffect(() => {
    void loadState().then((s) =>
      setStats({
        framesCaptured: s.framesCaptured,
        framesSent: s.framesSent,
        framesDeduped: s.framesDeduped,
        captureSkipped: s.captureSkipped,
      }),
    );
  }, []);

  const dedupRatio =
    stats.framesCaptured > 0
      ? (((stats.framesCaptured - stats.framesSent) / stats.framesCaptured) * 100).toFixed(1)
      : "—";

  return (
    <section className="rounded-lg border border-neo-border bg-neo-panel p-4 space-y-3">
      <h2 className="text-sm font-medium">Local capture efficiency</h2>
      <dl className="grid grid-cols-2 gap-2 text-sm">
        <dt className="text-neo-muted">Frames captured</dt>
        <dd>{stats.framesCaptured}</dd>
        <dt className="text-neo-muted">Keyframes sent</dt>
        <dd>{stats.framesSent}</dd>
        <dt className="text-neo-muted">Deduped</dt>
        <dd>{stats.framesDeduped}</dd>
        <dt className="text-neo-muted">Dedup savings</dt>
        <dd>{dedupRatio}%</dd>
      </dl>
      <div className="text-xs text-neo-muted">
        Skips:{" "}
        {Object.entries(stats.captureSkipped)
          .map(([k, v]) => `${k}=${v}`)
          .join(", ") || "none"}
      </div>
    </section>
  );
}

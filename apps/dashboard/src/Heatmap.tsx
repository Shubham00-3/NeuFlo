import React, { useEffect, useState } from "react";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
} from "recharts";
import { fetchUsage, fetchSessions, fetchTimeline } from "./api";

const COLORS = ["#3b82f6", "#8b5cf6", "#10b981", "#f59e0b", "#ef4444", "#06b6d4", "#ec4899"];

export function Heatmap() {
  const [cats, setCats] = useState<Array<{ name: string; value: number }>>([]);
  const [hours, setHours] = useState<Array<{ hour: string; n: number }>>([]);

  useEffect(() => {
    void (async () => {
      try {
        await fetchUsage();
        const { sessions } = await fetchSessions();
        const counts: Record<string, number> = {};
        const hourCounts = Array.from({ length: 24 }, (_, h) => ({
          hour: String(h).padStart(2, "0"),
          n: 0,
        }));
        for (const s of sessions.slice(0, 5)) {
          const tl = await fetchTimeline(s.id);
          for (const e of tl.events) {
            const c = e.activity_category ?? e.kind;
            counts[c] = (counts[c] ?? 0) + 1;
            const h = new Date(e.ts_client).getHours();
            hourCounts[h]!.n += 1;
          }
        }
        setCats(Object.entries(counts).map(([name, value]) => ({ name, value })));
        setHours(hourCounts);
      } catch {
        /* empty state */
      }
    })();
  }, []);

  if (!cats.length) {
    return <div className="text-slate-400 text-sm">No insight data yet.</div>;
  }

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <div className="rounded-lg border border-slate-800 p-4 h-80">
        <h3 className="text-sm font-medium mb-2">Category breakdown</h3>
        <ResponsiveContainer width="100%" height="90%">
          <PieChart>
            <Pie data={cats} dataKey="value" nameKey="name" outerRadius={100} label>
              {cats.map((_, i) => (
                <Cell key={i} fill={COLORS[i % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="rounded-lg border border-slate-800 p-4 h-80">
        <h3 className="text-sm font-medium mb-2">Hour-of-day activity</h3>
        <ResponsiveContainer width="100%" height="90%">
          <BarChart data={hours}>
            <XAxis dataKey="hour" tick={{ fontSize: 10 }} interval={2} stroke="#64748b" />
            <YAxis tick={{ fontSize: 10 }} stroke="#64748b" />
            <Tooltip />
            <Bar dataKey="n" fill="#3b82f6" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

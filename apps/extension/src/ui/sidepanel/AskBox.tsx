import React, { useState } from "react";
import { askAgent } from "../../lib/api-client";

export function AskBox() {
  const [q, setQ] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!q.trim()) return;
    setBusy(true);
    setAnswer("");
    try {
      const res = await askAgent(q);
      if (!res.ok || !res.body) {
        setAnswer(`Error ${res.status}`);
        return;
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const parts = buf.split("\n\n");
        buf = parts.pop() ?? "";
        for (const part of parts) {
          if (part.includes("event: token") || part.includes("event: result")) {
            const dataLine = part.split("\n").find((l) => l.startsWith("data:"));
            if (!dataLine) continue;
            try {
              const data = JSON.parse(dataLine.slice(5).trim()) as {
                text?: string;
                answer?: string;
              };
              if (data.text) setAnswer((a) => a + data.text);
              if (data.answer) setAnswer(data.answer);
            } catch {
              /* ignore */
            }
          }
        }
      }
    } catch (e) {
      setAnswer(String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border-t border-neo-border p-3 space-y-2">
      <div className="flex gap-2">
        <input
          className="flex-1 rounded-md bg-neo-bg border border-neo-border px-2 py-1.5 text-xs"
          placeholder='Ask: "summarize my last hour"'
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && void submit()}
        />
        <button
          disabled={busy}
          className="rounded-md bg-neo-accent px-3 py-1.5 text-xs disabled:opacity-50"
          onClick={() => void submit()}
        >
          Ask
        </button>
      </div>
      {answer && (
        <div className="text-xs text-slate-300 whitespace-pre-wrap max-h-40 overflow-auto">
          {answer}
        </div>
      )}
    </div>
  );
}

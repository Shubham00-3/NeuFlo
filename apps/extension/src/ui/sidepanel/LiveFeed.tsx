import React, { useEffect, useState } from "react";

export interface FeedItem {
  id: string;
  ts: string;
  category?: string;
  title: string;
  origin?: string;
  kind: string;
}

export function LiveFeed({ items }: { items: FeedItem[] }) {
  if (!items.length) {
    return (
      <div className="text-sm text-neo-muted text-center mt-12 px-4">
        No events yet. Browse after granting consent — narration appears here.
      </div>
    );
  }
  return (
    <ul className="space-y-2 p-3">
      {items.map((it) => (
        <li
          key={it.id}
          className="rounded-md border border-neo-border bg-neo-panel px-3 py-2 text-xs"
        >
          <div className="flex gap-2 items-center text-neo-muted">
            <span className="font-mono">
              {new Date(it.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
            {it.category && <span className="chip">{it.category}</span>}
            <span>{it.kind}</span>
          </div>
          <div className="mt-1 text-slate-200 truncate">{it.title}</div>
          {it.origin && <div className="text-neo-muted truncate">{it.origin}</div>}
        </li>
      ))}
    </ul>
  );
}

export function useLocalFeed(): FeedItem[] {
  const [items, setItems] = useState<FeedItem[]>([]);
  useEffect(() => {
    const port = chrome.runtime.connect({ name: "neoflo-ui" });
    port.onMessage.addListener((msg) => {
      if (msg?.type === "feed_item" && msg.payload) {
        setItems((prev) => [msg.payload as FeedItem, ...prev].slice(0, 100));
      }
    });
    return () => port.disconnect();
  }, []);
  return items;
}

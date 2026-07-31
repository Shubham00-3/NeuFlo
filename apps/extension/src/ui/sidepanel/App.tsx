import React from "react";
import { LiveFeed, useLocalFeed } from "./LiveFeed";
import { AskBox } from "./AskBox";
import { Controls } from "./Controls";

export function App() {
  const items = useLocalFeed();

  return (
    <div className="h-screen flex flex-col bg-neo-bg">
      <header className="border-b border-neo-border px-4 py-3">
        <h1 className="text-sm font-semibold">Live activity</h1>
        <p className="text-xs text-neo-muted">Narration of your browsing · privacy-first</p>
      </header>
      <Controls />
      <main className="flex-1 overflow-auto">
        <LiveFeed items={items} />
      </main>
      <AskBox />
    </div>
  );
}

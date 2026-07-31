/**
 * dHash worker placeholder — full algorithm lands in feat/perceptual-dedup.
 */
self.onmessage = (ev: MessageEvent) => {
  self.postMessage({ type: "error", error: "dhash not yet implemented", id: ev.data?.id });
};

export {};

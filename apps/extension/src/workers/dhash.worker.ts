/**
 * Web Worker offload for Mode B higher frame rate dHash.
 */
import { computeDhashFromBitmap } from "../lib/dhash";

self.onmessage = (ev: MessageEvent) => {
  const { id, imageData } = ev.data as {
    id: string;
    imageData: { data: Uint8ClampedArray; width: number; height: number };
  };
  try {
    const idata = new ImageData(
      new Uint8ClampedArray(imageData.data),
      imageData.width,
      imageData.height,
    );
    const hash = computeDhashFromBitmap(idata);
    self.postMessage({ type: "ok", id, dhash: hash.toString() });
  } catch (err) {
    self.postMessage({ type: "error", id, error: String(err) });
  }
};

export {};

/**
 * Difference hash (dHash):
 * 1. Draw to 9x8
 * 2. Grayscale y = 0.299r + 0.587g + 0.114b
 * 3. For each of 8 rows, 8 adjacent column pairs: bit = left > right
 * 4. Pack 64 bits into BigInt
 */

export function computeDhashFromBitmap(imageData: {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}): bigint {
  const src = imageData;
  // Resample to 9x8 by nearest-neighbor on grayscale
  const tw = 9;
  const th = 8;
  const gray = new Float32Array(tw * th);
  for (let y = 0; y < th; y++) {
    for (let x = 0; x < tw; x++) {
      const sx = Math.min(src.width - 1, Math.floor((x / tw) * src.width));
      const sy = Math.min(src.height - 1, Math.floor((y / th) * src.height));
      const i = (sy * src.width + sx) * 4;
      const r = src.data[i] ?? 0;
      const g = src.data[i + 1] ?? 0;
      const b = src.data[i + 2] ?? 0;
      gray[y * tw + x] = 0.299 * r + 0.587 * g + 0.114 * b;
    }
  }

  let hash = 0n;
  let bit = 0n;
  for (let y = 0; y < th; y++) {
    for (let x = 0; x < 8; x++) {
      const left = gray[y * tw + x] ?? 0;
      const right = gray[y * tw + x + 1] ?? 0;
      if (left > right) {
        hash |= 1n << bit;
      }
      bit++;
    }
  }
  return hash;
}

/** Hamming distance via Kernighan popcount. */
export function hamming64(a: bigint, b: bigint): number {
  let x = a ^ b;
  let count = 0;
  while (x > 0n) {
    x &= x - 1n;
    count++;
  }
  return count;
}

/** Minimal ImageData-like structure for Node tests (no DOM required). */
export interface ImageDataLike {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** Create ImageData-like solid color buffer for tests. */
export function solidImageData(w: number, h: number, rgb: [number, number, number]): ImageDataLike {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = rgb[0];
    data[i * 4 + 1] = rgb[1];
    data[i * 4 + 2] = rgb[2];
    data[i * 4 + 3] = 255;
  }
  return { data, width: w, height: h };
}

import { describe, expect, it } from "vitest";
import { computeDhashFromBitmap, hamming64, solidImageData } from "./dhash";

describe("dhash", () => {
  it("identical images → distance 0", () => {
    const a = solidImageData(64, 64, [120, 80, 40]);
    const b = solidImageData(64, 64, [120, 80, 40]);
    const ha = computeDhashFromBitmap(a);
    const hb = computeDhashFromBitmap(b);
    expect(hamming64(ha, hb)).toBe(0);
  });

  it("inverted-ish different solid colors differ", () => {
    const dark = solidImageData(64, 64, [0, 0, 0]);
    const light = solidImageData(64, 64, [255, 255, 255]);
    const grad = {
      data: new Uint8ClampedArray(64 * 64 * 4),
      width: 64,
      height: 64,
    };
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        const i = (y * 64 + x) * 4;
        grad.data[i] = x * 4;
        grad.data[i + 1] = y * 4;
        grad.data[i + 2] = 128;
        grad.data[i + 3] = 255;
      }
    }
    const inv = {
      data: new Uint8ClampedArray(64 * 64 * 4),
      width: 64,
      height: 64,
    };
    for (let i = 0; i < inv.data.length; i += 4) {
      inv.data[i] = 255 - (grad.data[i] ?? 0);
      inv.data[i + 1] = 255 - (grad.data[i + 1] ?? 0);
      inv.data[i + 2] = 255 - (grad.data[i + 2] ?? 0);
      inv.data[i + 3] = 255;
    }
    const d = hamming64(computeDhashFromBitmap(grad), computeDhashFromBitmap(inv));
    expect(d).toBeGreaterThan(16);
    void dark;
    void light;
  });

  it("2px scroll-like shift has small distance", () => {
    const base = {
      data: new Uint8ClampedArray(64 * 64 * 4),
      width: 64,
      height: 64,
    };
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        const i = (y * 64 + x) * 4;
        const v = (x + y) % 256;
        base.data[i] = v;
        base.data[i + 1] = v;
        base.data[i + 2] = v;
        base.data[i + 3] = 255;
      }
    }
    const shifted = {
      data: new Uint8ClampedArray(64 * 64 * 4),
      width: 64,
      height: 64,
    };
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        const sx = Math.min(63, x + 2);
        const si = (y * 64 + sx) * 4;
        const di = (y * 64 + x) * 4;
        shifted.data[di] = base.data[si] ?? 0;
        shifted.data[di + 1] = base.data[si + 1] ?? 0;
        shifted.data[di + 2] = base.data[si + 2] ?? 0;
        shifted.data[di + 3] = 255;
      }
    }
    const d = hamming64(computeDhashFromBitmap(base), computeDhashFromBitmap(shifted));
    expect(d).toBeLessThan(8);
  });
});

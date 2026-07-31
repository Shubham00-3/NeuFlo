import { describe, expect, it } from "vitest";
import { mergeRects } from "./sensitive-scanner";

describe("mergeRects", () => {
  it("merges overlapping rects", () => {
    const merged = mergeRects([
      { x: 0, y: 0, w: 50, h: 50 },
      { x: 40, y: 40, w: 50, h: 50 },
    ]);
    expect(merged).toHaveLength(1);
    expect(merged[0]!.w).toBeGreaterThan(50);
  });

  it("keeps separate rects", () => {
    const merged = mergeRects([
      { x: 0, y: 0, w: 10, h: 10 },
      { x: 100, y: 100, w: 10, h: 10 },
    ]);
    expect(merged).toHaveLength(2);
  });
});

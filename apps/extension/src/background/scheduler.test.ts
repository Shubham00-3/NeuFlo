import { describe, expect, it } from "vitest";
import { hamming64, isKeyframe } from "./scheduler";

describe("hamming64 / isKeyframe", () => {
  it("identical → distance 0", () => {
    expect(hamming64(0n, 0n)).toBe(0);
    expect(isKeyframe(0xabcn, 0xabcn)).toBe(false);
  });

  it("inverted → 64", () => {
    const a = 0xffffffffffffffffn;
    expect(hamming64(a, 0n)).toBe(64);
  });

  it("null previous is always keyframe", () => {
    expect(isKeyframe(1n, null)).toBe(true);
  });
});

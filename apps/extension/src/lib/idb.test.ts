import { describe, expect, it } from "vitest";
import { nextBackoffMs } from "./idb";

describe("nextBackoffMs", () => {
  it("is monotonic on average and capped", () => {
    const a0 = nextBackoffMs(0);
    const a3 = nextBackoffMs(3);
    const a10 = nextBackoffMs(10);
    expect(a0).toBeGreaterThanOrEqual(500);
    expect(a0).toBeLessThanOrEqual(1000);
    expect(a3).toBeGreaterThan(a0 - 500);
    expect(a10).toBeLessThanOrEqual(30_500);
  });
});

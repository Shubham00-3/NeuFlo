import { describe, expect, it } from "vitest";
import { newApiKey, newId } from "./ids";

describe("ids", () => {
  it("generates valid, unique ULIDs using global Web Crypto", () => {
    const ids = Array.from({ length: 100 }, () => newId());
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
    }
  });

  it("generates a prefixed device API key", () => {
    expect(newApiKey()).toMatch(/^nfl_[0-9a-hjkmnp-tv-z]{52}$/);
  });
});

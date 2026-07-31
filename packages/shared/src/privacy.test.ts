import { describe, expect, it } from "vitest";
import { isBlocked, isCapturableUrl, luhnValid, redactText, sanitizeUrl } from "./privacy";

describe("luhnValid", () => {
  it("accepts a known valid card number", () => {
    expect(luhnValid("4111111111111111")).toBe(true);
  });

  it("rejects non-cards", () => {
    expect(luhnValid("1234567890123456")).toBe(false);
  });
});

describe("redactText", () => {
  it("redacts email", () => {
    const r = redactText("contact me at alice@example.com please");
    expect(r.text).toContain("[email]");
    expect(r.applied).toContain("email");
  });

  it("redacts JWT", () => {
    const jwt =
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U";
    const r = redactText(`token=${jwt}`);
    expect(r.text).toContain("[jwt]");
    expect(r.applied).toContain("jwt");
  });

  it("redacts API key shapes", () => {
    const r = redactText("sk-ant_abcdefghijklmnopqrstuvwxyz");
    expect(r.applied).toContain("api_key");
    expect(r.text).toContain("[key]");
  });

  it("only redacts Luhn-valid cards", () => {
    const good = redactText("pay with 4111 1111 1111 1111 now");
    expect(good.applied).toContain("card");
    const bad = redactText("numbers 1234 5678 9012 3456 only");
    expect(bad.applied.includes("card")).toBe(false);
  });

  it("is idempotent", () => {
    const once = redactText("alice@example.com 4111111111111111");
    const twice = redactText(once.text);
    expect(twice.text).toBe(once.text);
  });

  it("redacts SSN", () => {
    const r = redactText("ssn 123-45-6789");
    expect(r.applied).toContain("ssn");
  });

  it("redacts phone", () => {
    const r = redactText("call +1 (555) 123-4567 today");
    expect(r.applied).toContain("phone");
  });
});

describe("sanitizeUrl", () => {
  it("strips token query params", () => {
    const r = sanitizeUrl("https://app.example.com/path?token=secret&code=xyz");
    expect(r.text).toBe("https://app.example.com/path");
    expect(r.applied).toContain("query_stripped");
  });

  it("keeps scrubbed q on google.com", () => {
    const r = sanitizeUrl("https://www.google.com/search?q=alice@example.com+postgres");
    expect(r.text).toContain("q=");
    // URL encoding may turn [email] into %5Bemail%5D
    expect(decodeURIComponent(r.text)).toContain("[email]");
    expect(r.text).not.toContain("alice@");
  });

  it("drops fragments", () => {
    const r = sanitizeUrl("https://example.com/page#section");
    expect(r.text).toBe("https://example.com/page");
    expect(r.applied).toContain("fragment_stripped");
  });
});

describe("isBlocked / isCapturableUrl", () => {
  it("blocks banking and password managers", () => {
    expect(isBlocked("https://secure.chase.com/login", ["*.chase.com"])).toBe(true);
    expect(isBlocked("https://my.1password.com/vault", ["*.1password.com"])).toBe(true);
  });

  it("rejects chrome:// and webstore", () => {
    expect(isCapturableUrl("chrome://extensions")).toBe(false);
    expect(isCapturableUrl("https://chrome.google.com/webstore/detail/x")).toBe(false);
    expect(isCapturableUrl("https://example.com")).toBe(true);
  });
});

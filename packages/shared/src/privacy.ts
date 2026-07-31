/**
 * Text scrubbing and URL sanitization applied to every string that leaves the device.
 * Returns { text, applied } so redactionApplied is populated honestly.
 */

export interface ScrubResult {
  text: string;
  applied: string[];
}

/** Luhn check for potential card numbers (digits only). */
export function luhnValid(digits: string): boolean {
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = Number(digits[i]);
    if (Number.isNaN(n)) return false;
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

const RULES: Array<{
  name: string;
  re: RegExp;
  to: string;
  check?: (match: string) => boolean;
}> = [
  {
    name: "email",
    re: /[\w.+-]+@[\w-]+\.[\w.]{2,}/g,
    to: "[email]",
  },
  {
    name: "card",
    re: /\b(?:\d[ -]*?){13,19}\b/g,
    to: "[card]",
    check: (m) => luhnValid(m.replace(/\D/g, "")),
  },
  {
    name: "phone",
    re: /\+?\d[\d\s().-]{8,}\d/g,
    to: "[phone]",
  },
  {
    name: "ssn",
    re: /\b\d{3}-\d{2}-\d{4}\b/g,
    to: "[ssn]",
  },
  {
    name: "jwt",
    re: /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g,
    to: "[jwt]",
  },
  {
    name: "api_key",
    re: /\b(sk|pk|ghp|gho|xox[bap])[-_][A-Za-z0-9_-]{16,}\b/g,
    to: "[key]",
  },
  {
    name: "long_token",
    re: /\b[A-Za-z0-9_-]{40,}\b/g,
    to: "[token]",
  },
];

/**
 * Apply all scrubbing rules to free-form text.
 * Idempotent: redactText(redactText(x).text) === redactText(x).
 */
export function redactText(input: string): ScrubResult {
  let text = input;
  const applied: string[] = [];

  for (const rule of RULES) {
    const re = new RegExp(rule.re.source, rule.re.flags);
    let changed = false;
    text = text.replace(re, (match) => {
      if (rule.check && !rule.check(match)) return match;
      changed = true;
      return rule.to;
    });
    if (changed && !applied.includes(rule.name)) {
      applied.push(rule.name);
    }
  }

  return { text, applied };
}

/** Search engines allowed to keep a scrubbed `q`/`query`/`search` param. */
const SEARCH_HOSTS = new Set([
  "www.google.com",
  "google.com",
  "www.bing.com",
  "bing.com",
  "duckduckgo.com",
  "www.duckduckgo.com",
  "search.yahoo.com",
]);

const SEARCH_PARAMS = new Set(["q", "query", "search"]);

/**
 * Keep scheme + host + path; drop query/fragment except allowlisted search params
 * (whose values are still scrubbed). Never store token/code/session params.
 */
export function sanitizeUrl(raw: string): ScrubResult {
  const applied: string[] = [];
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { text: "[invalid-url]", applied: ["invalid_url"] };
  }

  const clean = new URL(url.origin + url.pathname);
  if (url.search && SEARCH_HOSTS.has(url.hostname)) {
    for (const [key, value] of url.searchParams.entries()) {
      if (SEARCH_PARAMS.has(key)) {
        const scrubbed = redactText(value);
        clean.searchParams.set(key, scrubbed.text);
        for (const a of scrubbed.applied) {
          if (!applied.includes(a)) applied.push(a);
        }
      }
    }
  } else if (url.search) {
    applied.push("query_stripped");
  }
  if (url.hash) {
    applied.push("fragment_stripped");
  }

  return { text: clean.toString(), applied };
}

/** Default-deny domain patterns (user-editable; shipped defaults). */
export const DEFAULT_BLOCKLIST: string[] = [
  "*.bank*",
  "*.chase.com",
  "*.wellsfargo.com",
  "*.hdfcbank.com",
  "*.icicibank.com",
  "*.paypal.com",
  "*.stripe.com",
  "checkout.*",
  "*.coinbase.com",
  "*.binance.com",
  "*accounts.google.com*",
  "*login.microsoftonline.com*",
  "*.okta.com",
  "*.auth0.com",
  "*.1password.com",
  "*.lastpass.com",
  "*.bitwarden.com",
  "*.myhealth*",
  "*.patient*",
  "*.nhs.uk",
  "*.medicare.gov",
];

/**
 * Match a URL against blocklist patterns.
 * Patterns support `*` wildcards (converted to regex).
 */
export function isBlocked(url: string, blocklist: string[]): boolean {
  let hostname: string;
  let full: string;
  try {
    const u = new URL(url);
    hostname = u.hostname.toLowerCase();
    full = u.href.toLowerCase();
  } catch {
    return true;
  }

  for (const pattern of blocklist) {
    const p = pattern.toLowerCase().trim();
    if (!p) continue;
    // Glob → regex
    const escaped = p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
    const re = new RegExp(`^${escaped}$`, "i");
    if (re.test(hostname) || re.test(full) || full.includes(p.replace(/\*/g, ""))) {
      // Also allow substring-style patterns like *accounts.google.com*
      if (p.includes("*")) {
        const core = p.replace(/\*/g, "");
        if (core && (hostname.includes(core) || full.includes(core))) return true;
        if (re.test(hostname) || re.test(full)) return true;
      } else if (hostname === p || hostname.endsWith(`.${p}`)) {
        return true;
      }
    }
  }
  return false;
}

/** Schemes / hosts that must never be captured. */
export function isCapturableUrl(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const u = new URL(url);
    if (u.protocol === "chrome:" || u.protocol === "chrome-extension:") return false;
    if (u.protocol === "about:" || u.protocol === "devtools:") return false;
    if (u.hostname === "chrome.google.com" && u.pathname.startsWith("/webstore")) return false;
    if (u.hostname === "chromewebstore.google.com") return false;
    if (u.protocol !== "http:" && u.protocol !== "https:") return false;
    return true;
  } catch {
    return false;
  }
}

/** Consent version bump when consent text changes. */
export const CURRENT_CONSENT_VERSION = 1;

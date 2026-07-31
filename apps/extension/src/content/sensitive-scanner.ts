/**
 * Returns viewport-relative rects to black out. Scan on capture_request, cache 500ms.
 * Fail-closed is enforced by the capture pipeline if this times out.
 */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const SENSITIVE_SELECTORS = [
  'input[type="password"]',
  'input[autocomplete*="cc-"]',
  'input[autocomplete="one-time-code"]',
  'input[name*="card" i]',
  'input[name*="cvv" i]',
  'input[name*="ssn" i]',
  'input[name*="account" i]',
  'input[name*="routing" i]',
  "[data-sensitive]",
  'aria-label*="password" i', // handled specially below
  'iframe[src*="js.stripe.com"]',
  'iframe[src*="paypal.com"]',
  'iframe[title*="card" i]',
  'iframe[title*="Secure payment" i]',
];

const CSS_SELECTORS = SENSITIVE_SELECTORS.filter((s) => !s.includes("aria-label*="));

let cache: { at: number; rects: Rect[] } | null = null;
const CACHE_MS = 500;

function expandAndClamp(r: DOMRect, pad = 4): Rect {
  const x = Math.max(0, r.x - pad);
  const y = Math.max(0, r.y - pad);
  const w = Math.min(window.innerWidth - x, r.width + pad * 2);
  const h = Math.min(window.innerHeight - y, r.height + pad * 2);
  return { x, y, w: Math.max(0, w), h: Math.max(0, h) };
}

/** Merge overlapping axis-aligned rects. */
export function mergeRects(rects: Rect[]): Rect[] {
  if (rects.length <= 1) return rects.slice();
  const sorted = rects.slice().sort((a, b) => a.y - b.y || a.x - b.x);
  const out: Rect[] = [];
  for (const r of sorted) {
    const last = out[out.length - 1];
    if (
      last &&
      r.x <= last.x + last.w &&
      r.y <= last.y + last.h &&
      r.x + r.w >= last.x &&
      r.y + r.h >= last.y
    ) {
      const x2 = Math.max(last.x + last.w, r.x + r.w);
      const y2 = Math.max(last.y + last.h, r.y + r.h);
      last.x = Math.min(last.x, r.x);
      last.y = Math.min(last.y, r.y);
      last.w = x2 - last.x;
      last.h = y2 - last.y;
    } else {
      out.push({ ...r });
    }
  }
  return out;
}

export function scanSensitiveRects(): Rect[] {
  const now = Date.now();
  if (cache && now - cache.at < CACHE_MS) return cache.rects;

  const raw: Rect[] = [];
  for (const sel of CSS_SELECTORS) {
    try {
      document.querySelectorAll(sel).forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) raw.push(expandAndClamp(r));
      });
    } catch {
      /* invalid selector in some browsers */
    }
  }
  // aria-label password
  document.querySelectorAll("[aria-label]").forEach((el) => {
    const label = el.getAttribute("aria-label") ?? "";
    if (/password/i.test(label)) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) raw.push(expandAndClamp(r));
    }
  });

  const rects = mergeRects(raw);
  cache = { at: now, rects };
  return rects;
}

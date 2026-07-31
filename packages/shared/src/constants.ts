/** Capture scheduler constants (shared between extension and docs). */
export const MIN_INTERVAL_MS = 1_500;
export const MAX_INTERVAL_MS = 60_000;
export const DHASH_THRESHOLD = 8;
export const IDLE_DETECT_SECS = 60;
export const MAX_CAPTURE_PER_SECOND = 2;

/** Outbox flush triggers. */
export const OUTBOX_BATCH_COUNT = 25;
export const OUTBOX_FLUSH_MS = 10_000;
export const OUTBOX_MAX_ATTEMPTS = 8;
export const OUTBOX_MAX_BYTES = 512 * 1024;

/** Session boundary: idle gap that ends a session. */
export const SESSION_IDLE_GAP_MS = 15 * 60 * 1000;

/** Default retention. */
export const DEFAULT_RETENTION_DAYS = 30;

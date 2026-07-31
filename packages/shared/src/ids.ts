const CROCKFORD_BASE32 = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

function encodeTime(now: number): string {
  let value = now;
  let encoded = "";
  for (let i = 0; i < 10; i++) {
    encoded = CROCKFORD_BASE32[value % 32]! + encoded;
    value = Math.floor(value / 32);
  }
  return encoded;
}

function encodeRandom(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => CROCKFORD_BASE32[byte & 31]!).join("");
}

function ulid(): string {
  return `${encodeTime(Date.now())}${encodeRandom()}`;
}

/** Generate a new ULID (lexicographically sortable, client-side idempotency key). */
export function newId(): string {
  return ulid();
}

/** Generate a device-scoped API key (shown once at register). */
export function newApiKey(): string {
  return `nfl_${ulid().toLowerCase()}${ulid().toLowerCase()}`;
}

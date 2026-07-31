import { ulid } from "ulid";

/** Generate a new ULID (lexicographically sortable, client-side idempotency key). */
export function newId(): string {
  return ulid();
}

/** Generate a device-scoped API key (shown once at register). */
export function newApiKey(): string {
  return `nfl_${ulid().toLowerCase()}${ulid().toLowerCase()}`;
}

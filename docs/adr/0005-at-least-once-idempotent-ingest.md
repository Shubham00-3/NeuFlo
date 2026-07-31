# ADR-005: At-least-once delivery with client-generated idempotency keys

## Status

Accepted

## Context

Browsers close mid-flush; networks flake. Exactly-once is unrealistic on the client.

## Decision

Each event carries a client ULID `eventId`. The server upserts with `ON CONFLICT DO NOTHING`. Outbox retries with exponential backoff and dead-letter after 8 attempts.

## Consequences

Duplicates are free; loss is not. Clients only remove accepted ids from the outbox.

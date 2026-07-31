# Data model

## Event envelope

Every activity is an `ActivityEvent` (zod) with a client-generated **ULID** `eventId` used as the idempotency key on ingest.

| Field | Purpose |
|---|---|
| `eventId` | ULID, client-owned, `INSERT … ON CONFLICT DO NOTHING` |
| `schemaVersion` | Currently `1`; unknown versions rejected |
| `deviceId` / `sessionId` | Device and session scope |
| `kind` | Navigation, click, keyframe, idle, … |
| `tsClient` / `monotonicMs` | Wall clock + ordering within a process |
| `page` | Sanitized URL, origin, title |
| `element` | Tag/role/label + `selectorHash` (never raw CSS path) |
| `frameRef` | Optional frame id for keyframes |
| `redactionApplied` | Honest list of scrubbers that fired |

Batches (`EventBatch`) carry 1–200 events, ≤512 KB.

## Postgres tables

- **devices** — API key hash, consent version, retention, pause flag
- **sessions** — time bounds, narrative, embedding
- **events** — normalized activity rows
- **frames** — redacted JPEG metadata + dHash
- **frame_analyses** — vision JSON + tokens/cost + embedding
- **jobs** — Postgres-as-queue (`SKIP LOCKED`)
- **daily_rollups** — per-day cost and category breakdown
- **audit_log** — consent, pause, purge, export, blocklist changes

## Vision output

`FrameAnalysis` is strict tool-schema JSON: category, app/site, UI state, visual transition, intent, entities, sensitivity flag, summary, confidence. No free-form prose beyond `summary`.

## Privacy on the wire

All titles, labels, and URLs are scrubbed client-side (`redactText` / `sanitizeUrl`) before upload. Frames are black-boxed for sensitive inputs **before** dHash and upload — the server never sees raw pixels of password fields.

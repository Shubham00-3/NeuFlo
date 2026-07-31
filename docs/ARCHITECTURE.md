# Architecture

NeoFlo Lens is a monorepo with three apps and two packages:

| Piece | Role |
|---|---|
| `apps/extension` | Chrome MV3 capture, redaction, outbox, side panel |
| `apps/api` | Fastify ingest, frames, agent, export |
| `apps/api` worker | Postgres job queue → vision analysis |
| `apps/dashboard` | Timeline, filmstrip, search, cost |
| `packages/shared` | Zod contracts, privacy helpers, IDs |
| `packages/vision` | Claude + Mock providers, prompts, cost |

```mermaid
flowchart TB
  subgraph CHROME["Chrome Extension (MV3)"]
    CS["Content Script<br/>DOM signals + sensitive-rect scanner"]
    SW["Service Worker<br/>orchestrator · scheduler · outbox"]
    OFF["Offscreen Document<br/>getDisplayMedia · OffscreenCanvas"]
    SP["Side Panel (React)<br/>live feed · ask box · controls"]
    OPT["Options Page<br/>consent · privacy · retention"]
    IDB[("IndexedDB<br/>outbox + local store")]
  end

  subgraph API["Backend (Fastify + TS)"]
    ING["POST /v1/events:batch"]
    FRM["POST /v1/frames"]
    AGT["POST /v1/agent/ask"]
    WRK["Enrichment Worker"]
  end

  subgraph DATA["Data"]
    PG[("Postgres 16 + pgvector")]
    S3[("MinIO / S3")]
  end

  LLM["Vision Provider<br/>Claude | Mock"]
  DASH["Dashboard"]

  CS -->|"port msg"| SW
  SP --> SW
  OPT --> SW
  SW <-->|"chrome.runtime"| OFF
  SW --> IDB
  IDB -->|"batch flush"| ING
  OFF -->|"redacted JPEG"| FRM
  ING --> PG
  FRM --> S3
  PG --> WRK
  S3 --> WRK
  WRK --> LLM
  WRK --> PG
  AGT --> PG
  AGT --> LLM
  DASH --> API
  SP -->|"ask"| AGT
```

## Design decisions

See ADRs in `docs/adr/`:

1. Event-triggered capture over fixed polling  
2. Client-side redaction before the network  
3. Offscreen document for Mode B media  
4. Backend-proxied model calls (no keys in the extension)  
5. At-least-once delivery with client ULID idempotency  

## MV3 constraints (handled in code)

- Service worker lifecycle → state in `chrome.storage` + IndexedDB; alarms not `setInterval`
- `captureVisibleTab` 2/s quota → token bucket
- Fail-closed sensitive-rect query (200 ms) → skip frame if unreachable
- Mode A uses SW `OffscreenCanvas`; Mode B uses a single offscreen document

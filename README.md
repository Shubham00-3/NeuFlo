# NeoFlo Lens

[![CI](https://img.shields.io/badge/CI-GitHub%20Actions-blue)](.github/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

> A Visual AI agent (Chrome MV3) that observes browser activity, understands on-screen state with a vision model, and builds a private, searchable activity timeline.

**Demo:** install → consent → browse → side panel narrates → dashboard fills → ask _"what was I doing?"_ → grounded answer.  
_The whole pipeline runs with zero API keys — `MockVisionProvider` stands in for Claude. See [Quickstart](#quickstart)._

## What it does

- **Visual capture** on semantic triggers (not fixed 1 fps), with dHash keyframe selection to drop near-duplicate frames
- **Privacy-first redaction** before the network (password fields black-boxed, PII scrubbed, default-deny domains)
- **Offline-first outbox** with ULID idempotency into Postgres
- **Vision understanding** → strict JSON (category, UI state, intent, entities) via mock or Claude
- **Agent loop** with read-only tools so you can ask "what was I working on?"

## Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full mermaid diagram. High level:

```
Extension (capture → redact → dHash → outbox)
    → Fastify API (ingest + frames)
    → Worker (vision) → Postgres + MinIO
    → Dashboard + side panel agent
```

## Quickstart

```bash
git clone <repo> && cd NeoFlo   # or neoflo-lens
pnpm install
cp .env.example .env           # works as-is; mock provider, no keys needed
docker compose up -d           # postgres (host :5433) + minio (:9000)
pnpm db:migrate && pnpm seed   # prints a device API key
pnpm dev                       # api :8787 + worker + dashboard :5173
pnpm --filter @neoflo/extension build
# Chrome → chrome://extensions → Developer mode → Load unpacked → apps/extension/dist
```

> Postgres is published on **host port 5433** so it does not clash with a local Postgres on 5432.

Paste the seed API key into the dashboard header. Optional: set `ANTHROPIC_API_KEY` and `VISION_PROVIDER=claude` for real vision.

## How the visual pipeline works

1. Trigger (nav, click, scroll-stop, tab switch, …)
2. `shouldCapture` guards (consent, pause, idle, blocklist, rate limit)
3. `captureVisibleTab` → downscale ≤1024px
4. Sensitive rects black-boxed **on device**
5. dHash; near-duplicates discarded
6. Keyframe uploaded → worker → structured `FrameAnalysis`

**Efficiency:** every capture is counted, so the dedup ratio (frames captured vs. frames actually uploaded) is reported per device by `GET /v1/usage` and in the dashboard's Cost & Efficiency panel.

## Privacy by design

|          |                                                                 |
| -------- | --------------------------------------------------------------- |
| Captured | Redacted JPEGs + event kinds + sanitized URLs/titles            |
| Redacted | Passwords/cards/OTP regions, emails, phones, JWTs, keys         |
| Blocked  | Banking, health, auth, password managers (editable)             |
| Never    | Incognito, chrome://, Web Store, clipboard contents, keystrokes |
| Keys     | **Anthropic API key never ships in the extension**              |
| Controls | Pause, local-only, retention TTL, export, panic purge           |

Details: [PRIVACY.md](PRIVACY.md) · [THREAT_MODEL.md](THREAT_MODEL.md)

## Data model

Devices → sessions → events / frames → frame_analyses · jobs · daily_rollups · audit_log.  
Contracts: [docs/DATA_MODEL.md](docs/DATA_MODEL.md)

## Testing

```bash
pnpm test:unit
pnpm test:integration   # needs DATABASE_URL / docker
pnpm test:e2e           # optional RUN_EXT_E2E=1 after extension build
```

Unit coverage includes dHash, redaction, URL sanitize, EventBatch zod, backoff, rect merge.

## Engineering notes / trade-offs

- **Postgres-as-queue** (`SKIP LOCKED`) instead of Redis — one less service for a take-home.
- **No OCR** — the vision model subsumes text-in-image understanding.
- **Device-scoped keys**, not multi-tenant user accounts — right scope for the brief.
- **Hand-rolled Vite multi-entry** for the extension — more legible than crxjs/wxt for review.
- At ~10k users you would split the worker, add object-store lifecycle policies, and real embedding generation for hybrid search.
- Mode B (`getDisplayMedia`) is opt-in; Mode A is the default happy path.
- Mock provider makes `pnpm dev` demoable without secrets.

## Git history

This repo preserves full branch history with `--no-ff` merges. Inspect:

```bash
git log --graph --oneline --all | head -60
```

Policy: [CONTRIBUTING.md](CONTRIBUTING.md) · [docs/GIT_WORKFLOW.md](docs/GIT_WORKFLOW.md)

## Ethics & intended use

NeoFlo Lens is a **consent-based self-quantification** tool. It is not designed for covert employee monitoring. Capture is off until the user accepts a plain-language consent screen.

## License

MIT

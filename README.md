# NeoFlo Lens

> A Visual AI agent (Chrome MV3 extension) that observes browser activity, understands it with a vision model, and persists structured events to a database.

**Status:** Scaffold — full implementation in progress across feature branches.

## The problem

Build a Chrome extension that tracks user browser activities and posts them into a database — with real visual understanding, privacy-first design, and a preserved git history (no squashed merges).

## Quickstart

```bash
pnpm install
cp .env.example .env
docker compose up -d
pnpm db:migrate && pnpm seed
pnpm dev
# Chrome → chrome://extensions → Load unpacked → apps/extension/dist
```

## License

MIT

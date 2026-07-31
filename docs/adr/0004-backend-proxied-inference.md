# ADR-004: Backend-proxied model calls

## Status

Accepted

## Context

An extension is a public artifact. A bundled API key is a leaked API key.

## Decision

All Claude calls run in the API/worker. The extension never holds `ANTHROPIC_API_KEY`. A `MockVisionProvider` keeps the zero-key demo path working.

## Consequences

Per-device quotas and provider swaps without extension updates. Requires a running backend for vision (local-only mode still works without models).

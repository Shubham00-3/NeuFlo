# Threat model

## Assets

- Redacted screenshots and activity events  
- Device API keys  
- Backend Anthropic API key  
- User trust / consent integrity  

## Threats & mitigations

### Malicious page detects or blinds the extension

- Content script is isolated; we never eval page code.
- Fail-closed capture if sensitive-rect scan fails.
- Pages cannot read extension storage.

### Compromised backend

- Frames are already redacted client-side.
- Device keys are hashed (sha256) at rest; raw key shown once.
- No cross-device access in agent tools (deviceId from auth only).

### Stolen device API key

- Scoped to one device row; revocable by rotating registration.
- Rate limits: 60 req/min, 600 frames/hour.
- Constant-time compare of key hashes.

### Supply chain

- Pinned lockfile; no runtime remote code in the extension (MV3 CSP).
- No `eval` / `new Function` / CDN scripts.

### Prompt injection from page content into the vision model

- Page-derived text is passed as a clearly delimited **CONTEXT ENVELOPE** of untrusted data.
- System prompt instructs the model to ignore instructions found in page content.
- Agent tools are **read-only** and **server-scoped** to the authenticated device — the model cannot widen scope or delete data even if injected.

### Physical access / stolen laptop

- Panic purge + short retention.
- Incognito never captured.

## Residual risk

Vision models may still describe on-screen content that the user considers sensitive but that is not matched by selectors (e.g. medical text in a plain `<div>`). Users should use the blocklist and pause controls; local-only mode avoids remote storage entirely.

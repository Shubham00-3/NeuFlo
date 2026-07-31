# Privacy

NeoFlo Lens is a **consent-based self-quantification** tool, not employee surveillance.

## Principles

1. **Nothing captures until consent** is granted at the current consent version.
2. **Redact before the network** — sensitive pixels and text never leave the device in raw form.
3. **No model API keys in the extension** — inference is backend-proxied.
4. **Default-deny** for banking, health, auth, and password-manager domains.
5. **Incognito hard-excluded**; `chrome://` and Web Store pages never captured.
6. **Local-only mode** works without upload or model calls.
7. **Export and panic purge** are first-class controls.

## What is captured

| Signal | Details |
|---|---|
| Frames | JPEG of visible tab on semantic triggers (Mode A default) |
| DOM events | kind only for copy/paste; no clipboard contents; no keystrokes |
| Page context | sanitized URL (query stripped except scrubbed search `q`), title, origin |

## What is redacted

- Password, card, OTP, SSN-ish, payment iframe regions (black box)
- Emails, phones, cards (Luhn), JWTs, API-key-shaped strings, long tokens
- User-editable blocklist + shipped defaults

## Retention & deletion

- Default 30 days (1–365 configurable)
- `GET /v1/export` NDJSON
- `DELETE /v1/device/data` + local storage/IndexedDB clear

## Threat notes

See `THREAT_MODEL.md` for prompt-injection, stolen device keys, and compromised backend cases.

# ADR-002: Redact in the extension, before the network

## Status

Accepted

## Context

Server-side redaction means password/card pixels already left the machine.

## Decision

Black-box sensitive regions on an OffscreenCanvas and scrub text before dHash and upload. Fail closed if the content-script scanner is unreachable.

## Consequences

Redaction is irreversible and auditable via `redactionApplied`. Slight risk of over-redaction; preferred to under-redaction for a take-home that is inherently invasive.

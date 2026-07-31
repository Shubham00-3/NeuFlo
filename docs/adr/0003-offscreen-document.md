# ADR-003: Offscreen document for media + canvas (Mode B)

## Status

Accepted

## Context

MV3 service workers have no DOM; `getDisplayMedia` and `<video>` frame grabbing are impossible there.

## Decision

Mode A uses SW-available `OffscreenCanvas` + `createImageBitmap` with `captureVisibleTab`. Mode B (opt-in continuous capture) uses a single offscreen document with reason `USER_MEDIA`, created under a getContexts guard.

## Consequences

Mode A needs no extra permission prompt. Mode B requires a user gesture from options/popup to start the display stream.

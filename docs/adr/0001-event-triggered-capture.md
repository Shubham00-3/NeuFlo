# ADR-001: Event-triggered capture over fixed-interval polling

## Status

Accepted

## Context

Fixed 1 fps capture yields 86,400 frames/day, mostly identical, and burns vision tokens.

## Decision

Capture on semantic triggers (navigation, SPA route, tab switch, click, scroll-stop, idle-end, heartbeat) and gate uploads with perceptual dHash change detection.

## Consequences

~95% frame reduction at equal information content. Requires careful MV3 scheduler state persistence and rate limiting for `captureVisibleTab`.

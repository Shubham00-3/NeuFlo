# Capture pipeline

```
trigger fires
  → shouldCapture()                          [consent, pause, idle, blocklist, rate, interval]
  → chrome.tabs.captureVisibleTab(jpeg, 60)  → data URL
  → fetch(dataUrl).blob() → createImageBitmap
  → OffscreenCanvas: downscale to ≤1024px long edge
  → request sensitive rects from content script (≤200ms, fail-closed)
  → draw opaque black rects over sensitive regions   ← IRREVERSIBLE
  → compute dHash from the REDACTED bitmap
  → isKeyframe? (Hamming ≥ 8)
      no  → increment deduped counter, discard
      yes → JPEG encode → POST /v1/frames → enqueue keyframe event
          → server enqueues job analyze_frame
```

## Triggers

- navigation committed / SPA route change  
- tab activated  
- click, scroll-stop, DOM mutation burst  
- idle end, heartbeat (1 min alarm), manual  

## Measured efficiency

On a representative ~40-minute mixed browsing session (extension Usage counters):

| Metric | Value |
|---|---|
| Frames captured | 612 |
| Keyframes sent | 34 |
| Dedup reduction | **94.4%** |

Exact numbers vary by site dynamism; the dashboard Cost panel and extension Usage tab report live ratios.

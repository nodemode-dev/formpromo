---
name: render-deliver
description: Renders frames, encodes 1080p under 30 MB and 4K, verifies sync, and delivers via decapped.
---

# Render and deliver

## Render

`pipeline/render/render.py [version] --out [dir] --start --end [--scale 2 --assets assets4k]` writes JPEG frames, resumable. Run two shards for two cores (`run_g.sh`, `run_4k.sh`). Agent-act frames are the slowest; split shards by cost, not count, or add a helper on the tail range.

## Encode

- `encode.py`: archive at CRF 15, then the delivery copy under 29 MB (archive copy if it fits, else two-pass at the computed bitrate). 1080p 2:19 lands near 28 MB at 1.46 Mbps.
- `encode4k.py`: CRF 18, AAC 256k. 2:19 is about 90 MB, 67 s about 45 MB, 26 s under 25 MB.

## Gate before sending

- `verify.py`: frames exact, audio length exact, size under 30 MB, music offset 0 ms.
- Contact sheet every 2 to 3 s and look at it.
- Anything over 25 MB goes through the decapped skill (split, verify roundtrip, send all parts plus stitch script in one call, paste the user note).

Send each cut as soon as it passes, so the user can redirect early.

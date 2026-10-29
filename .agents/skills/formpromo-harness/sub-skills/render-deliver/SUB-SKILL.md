---
name: render-deliver
description: Renders frames, encodes 1080p under 30 MB and 4K, verifies sync, and delivers via decapped.
---

# Render and deliver

## Render

`pipeline/render/render.py [version] --out [dir] --start --end [--scale 2 --assets assets4k]` writes JPEG frames, resumable. Run two shards for two cores (`run_g.sh`, `run_4k.sh`). Agent-act frames are the slowest; split shards by cost, not count, or add a helper on the tail range.

A page of your own (a hand-cut `timeline.html` for another app) needs no copy of `render.py`: `./formpromo timeline render PAGE [--query '?cut=30'] [--frames 0,270] [--shards 2]` frame-steps any page with `seekToFrame(f)` and `TOTAL_FRAMES` (other names through `--ready` and `--total`, one canvas through `--clip '#c'`), and `./formpromo timeline deliver FRAMES OUT.mp4 --audio BED --max-mb 30` encodes and runs the gate below. README, Your own timeline page, has the contract.

## Encode

- `encode.py`: archive at CRF 15, then the delivery copy under 29 MB (archive copy if it fits, else two-pass at the computed bitrate). 1080p 2:19 lands near 28 MB at 1.46 Mbps.
- `encode4k.py`: CRF 18, AAC 256k. 2:19 is about 90 MB, 67 s about 45 MB, 26 s under 25 MB.

## Draft, master and the bundle

- Render a draft first to judge rhythm, then the master (the ladder is in `references/brief-and-ladder.md`). Run one render at a time on a machine, and delete superseded renders, keeping the current and the previous.
- Tall frames come from the template's 9:16 layout, never a crop of the wide render.
- Deliver one bundle: the film and its cutdowns, the credits text written beside each export, and the review sheet. No clicks, ticks or whooshes are in any mix (the renderer keeps them in a second muted track); the cursor is the owner's white cursor.
- A new version replaces the old one only when the two, side by side, win the comparison. Keep a version log.

## Gate before sending

- `verify.py` (or `./formpromo timeline deliver --check FILM --audio BED --frames N` for any film): frames exact, audio length exact, size under 30 MB, music offset 0 ms.
- Contact sheet every 2 to 3 s and look at it.
- Anything over 25 MB goes through the decapped skill (split, verify roundtrip, send all parts plus stitch script in one call, paste the user note).

Send each cut as soon as it passes, so the user can redirect early. In the hand-off say in one line what was checked (the named frames, the numbers) and offer the next step.

## Hard lessons

- Two renders at once on a small machine stall both.
- A hot render folder fills the disk: delete what a newer render replaced.
- A film that passed `verify.py` can still have a dark frame at a seam; look at the strip.

---
name: intro-swap
description: Swaps the intro placeholder for the final image and re-renders the opener.
---

# Intro swap

The opener is a still picture under a camera, so swapping it is a re-render, not a re-shoot.

## Steps

1. `python3 pipeline/render/intro.py 1 [path-to-image]` (and `2` for 4K): centre-crops to 3:2, writes `intro.jpg` and `opener_window.jpg` (the picture composited onto the measured canvas rect 84,174 1227 x 818 and the Navigator thumbnail).
2. Set the camera in `intro.py` `CAM`: `s01` push-in centre and zoom, `s02` pan target and zoom. The placeholder plate draws the S02 framing as a dashed box; frame the new image the same way.
3. Re-render only the opener frames (S01 to S03 ranges from `data/versions.js`) with `render.py --force --start --end`, then re-encode.
4. Cards recorded on the old intro document (C1 Layers, C11 Keyframes on formvis) still show the old picture; re-record them with the capture sub-skill on the new image if it must match.

## Hard lessons

- Frame the new image the way the placeholder's dashed box frames S02, or the pan lands on nothing.
- Look at the opener frames before re-encoding.

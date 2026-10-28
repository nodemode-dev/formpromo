---
name: timeline
description: Builds and changes timeline.html scenes, pacing, remap and zoom panels for the promo film.
---

# Timeline

`pipeline/timeline/timeline.html` is the film. `seekToFrame(f)` sets every pixel from the frame index and returns a promise that resolves when images decode. No CSS animation, no clock reads, no playing video.

## Prep

`pipeline/render/prep.py [1|2]` makes display-size window frames, zoom-panel crops from the 4K originals, and an edit plan per take: `skip` (menu navigation, cut with a dissolve), `fast` (typing), `keep` (app-clock runs at real speed). The zoom-panel camera rests on each click or drag and eases between them, then settles on a result crop (`p/r.jpg`).

## Scene kit

- Card: typed title with orange caret, window left (rotateY 8), zoom panel right, keycaps from key events, two-layer images for dissolves. `WIDE` cards drop the panel for full dialogs.
- `remap()`: steady speed up to `MAX_SPEED` 1.4, skips as dissolves, head trimmed if needed, tail hold 22 percent of the slot.
- Opener: the intro plate under a camera (`data/intro.js`), pulling back into the app window (`opener_window.jpg`) with the reveal copy landing on `drop1`.
- Agent act: terminal stills left, window right with cross-faded frames, step chips, session time weighted to linger around tool calls.
- Close: exports fan, OS windows, price line, end card pulsing on `hit`.

New app: the words, timing, wide cards and retitles come from the kit and the template through a promo document (`./formpromo build --stage`), which the timeline plays instead of `data/versions.js`; only the result centres in `prep.py` are still per app. Look at frames before rendering: render 20 to 30 test frames with `render.py --frames` (for a page of your own, `./formpromo timeline render PAGE --frames ...`) and contact-sheet them with `sheet.py`.

## Hard lessons

- No CSS animation, no clock reads, no playing video: every pixel is a function of the frame.
- Fast-forwarded takes read as jarring; keep playback near 1.4x and cut menu navigation with dissolves.
- Hold every result before moving on.

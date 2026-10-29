---
name: capture
description: Records form* app takes as stepped 4K frames with shot.json, including the real Claude Code agent session.
---

# Capture

Records the app as footage. Each take is a folder `rec/[take]/` with `f/*.jpg` (3840 x 2160) and `shot.json` (frames with time and duration, events, cursor path).

## How it works

- `pipeline/capture/lib.py` drives Playwright at 1920 x 1080 with device scale 2. Every drag, key and slider move is one film frame followed by a capture, so motion lands at exactly 30 fps however slow the machine.
- The cursor is drawn into the page (headless shows none), with an orange ring on clicks; the page reports a Mac so menus show Command shortcuts.
- App animations run on a film clock: timers and CSS animations are stepped per frame where they must be seen (C6's 3 s run).
- Processing waits are cut to the result and logged as `cut` events with real seconds.
- `pipeline/capture/shots/*.py`: one script per take family (opener, cards, c6, wall, agent, terminal). Copy the nearest one for a new app.
- The agent act: `run_cc.py` runs a real Claude Code session against the app's MCP server with a written brief; the window is captured in real time and `terminal.py` draws the terminal panel from the session's stream-json log as transparent stills.

## For a new form* app

Start servers (`start_servers.sh` pattern), survey the UI (`survey*.py`, `probe_ui.py`) to find selectors and dialog rects, then script takes. Record a rehearsal take first and contact-sheet it with `sheet.py`.

## For an app that is not a form* app

No new driver code: declare the takes in a JSON file and run `./formpromo capture take takes.json` (README, Capturing any web app). Camera moves (zoom, pan, scroll) are `wheel` or `drag` motions on the `paint` clock, one step per film frame, never a real-time screencast sped up in the edit, which plays choppy. Animations the app runs itself (a Flutter CanvasKit ticker, a time-lapse, particles) go on the `film` clock, or the `hook` clock when the app exposes a step function. Test accounts are masked at capture time with the take's `redact` block (`replace` and `forbid` for DOM text, `rect` masks for a canvas), not repainted afterwards. Check every moving take with `./formpromo capture smooth rec/<slug> --strict` before it goes into the edit.

## Hard lessons

- Show only what the product really shows; never stage a result it cannot produce.
- Measure overlay rectangles from pixels, never from estimates.
- Captures of the owner's own apps are the owner's to show; footage and stock never enter the repository.
- A real-time screencast of a zoom has irregular frames, and speeding it up in the edit makes the gaps worse; doubling the frame rate does not fix it. Step it.
- A take's sign-in seed and its credentials live in the project's private folder, never in the takes file or the repository.
- DOM masks cannot see closed shadow roots or text drawn into a canvas (Flutter CanvasKit, WebGL, canvas charts): there, mask by `rect` and look at every frame range on a contact sheet; a clean `forbid` says nothing about canvas pixels.

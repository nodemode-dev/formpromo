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

## Hard lessons

- Show only what the product really shows; never stage a result it cannot produce.
- Measure overlay rectangles from pixels, never from estimates.
- Captures of the owner's own apps are the owner's to show; footage and stock never enter the repository.

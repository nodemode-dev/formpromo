---
name: uiux-theme-kit-consumer
description: "Wire an exported theme kit (tokens.css, glass.css, background.js, icons.js, demo.html, theme.json, AGENT_README.md) into any build as a hard visual spec. Use when applying, integrating, or retheming with a kit, or when demo.html is the acceptance target."
---

# Theme Kit Consumer

## Purpose

Take a themeanizor theme kit and make a real application wear it exactly,
without redesigning anything. The kit is the FINAL visual design; wire
functionality into it.

A complete worked example ships in
`assets/orange-hollow-interactive-theme-theme-kit/` (a real export: black
bg, `#ff9448` accent, near-flat 1px blur glass, comet-trail cell
background). Open its `demo.html` to stand inside the target; copy panel
markup from it rather than inventing structure.

## Workflow

1. Read the kit's own `AGENT_README.md` first; it is written for exactly
   this job and states the kit-specific physics and rules.
2. Load `references/kit-contract.md` (file roles, load order, the full
   `data-*` attribute table, the `tz-*` class inventory, the z-model).
3. Load `references/integration-recipes.md` for the target stack (static
   HTML, Vite/TS, React notes, retheming, kit swapping).
4. Integrate in this order: tokens.css, glass.css, `<html>` data
   attributes, mount `background.js` on `body`, wrap app content in
   `.tz-scope`, build panels from the `.glass tz-panel` anatomy, route all
   icons through `icons.js`.
5. Verify against `demo.html` side by side, then hand to
   `uiux-verification`.

## Non-negotiables (from the kit contract)

- Never hardcode a color, radius, blur, shadow, font size, or spacing;
  compose tokens. Retheme by overriding variables.
- Panels are `.glass tz-panel` with `.tz-panel-hd` (title, collapse, close)
  and `.tz-panel-bd` bodies of `.tz-row` groupings.
- Icons are inline currentColor SVG from `icons.js`; add new glyphs on the
  24px grid; no icon libraries, no emojis.
- Keep the `data-*` attributes on `<html>`; `glass.css` keys behavior off
  them.
- Background mounts once on `body` at z 0; all UI at z 1 or higher. Its
  physics values are design decisions, not tunables.
- `demo.html` elements marked "set src" had local files at design time;
  wire real sources in, keep the frame styling. `blob:` URLs in
  `theme.json` are design-session leftovers and cannot resolve; treat them
  as "src to be provided".

## Common failure modes

- Loading glass.css before tokens.css (variables undefined, glass goes
  opaque).
- Forgetting the `<html>` data attributes, so row styles, icon placement,
  and title effects silently fall back.
- Mounting the background inside a scrolling container instead of `body`.
- Rebuilding panels with bespoke CSS that drifts from the kit.
- "Improving" the aesthetic. Do not.

## Final response

Report files touched, where each kit file is loaded, the data attributes
set, how the background is mounted, a `demo.html` comparison note, and
anything intentionally deferred (unset srcs, fonts not yet self-hosted).

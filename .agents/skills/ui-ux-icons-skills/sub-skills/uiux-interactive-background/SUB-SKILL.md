---
name: uiux-interactive-background
description: "The pointer-reactive background system (background.js): mounting, configuration, patterns, influence shapes, trail physics, custom patterns and shapes, the image layer, and performance. Use for anything about the animated lattice background in a kit or the repos."
---

# Interactive Background

## Purpose

Own everything about the exported `background.js` module and its live twin
inside themeanizor: a full-viewport canvas lattice whose cells light up
around the pointer with designed physics, colored by the live `--accent`
token.

## Mounting contract

```js
import { mountBackground } from "./background.js";
const dispose = mountBackground(document.body);          // designed physics
mountBackground(document.body, { radius: 500 });         // field overrides
mountBackground(document.body, { enabled: false });      // reduced motion
```

- Creates a `position: fixed; inset: 0; z-index: 0; pointer-events: none`
  layer with a canvas, prepended to the host. Mount ONCE on `body`; UI sits
  above at z 1+. Returns a dispose function.
- Physics ship inlined as `DEFAULT_CONFIG`; they are design decisions from
  the kit. Override only for functional reasons and say so.
- The module reads `--accent` from the document root (hex, short hex, or
  rgb()) and falls back to the kit's accent; retheming the token re-colors
  the lattice with no code change.
- DPR is capped at 2; cells are tracked in a sparse map; pointerleave
  deactivates; v1.1.3 modules idle the frame loop and hide the canvas when
  `enabled` is false.

Load `references/background-config.md` before tuning, adding custom
patterns/shapes, or debugging drawing.

## When editing inside the themeanizor repo (not a kit)

There are TWO implementations that must stay identical: the live renderer
`frontend/src/ui/components/background.ts` and the exporter
`frontend/src/engine/export/backgroundjs.ts` (which emits the standalone
module). This is the repo's "twin discipline": any change to drawing,
distance, trail, gating, or image-layer logic in one MUST be mirrored in
the other in the same change set, and noted in BUILD_NOTES.md. Breaking the
twin silently forks preview from export.

## Common failure modes

- Mounting per-route or inside a scroll container (double canvases, wrong
  fixed geometry).
- Setting the canvas or its layer to a positive z-index "to see it" and
  covering the UI.
- Custom pattern paths authored on a non-24 grid (they render scaled
  oddly; the drawing code scales from a 24-unit space and compensates
  lineWidth by 1/scale).
- Expecting fill on stroke-only patterns (crosses, lines, chevrons,
  slashes, asterisks, waves ignore `fillCells`).
- Editing one twin in the repo and not the other.

## Final response

Report the mount location and any overrides (with justification), pattern
and shape in effect, custom pattern/shape definitions added, and how the
pointer reaction was verified (interaction test or DOM/canvas assertion).

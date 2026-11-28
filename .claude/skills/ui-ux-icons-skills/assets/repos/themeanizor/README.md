# themeanizor

A standalone, frontend-only UI/UX design instrument. It extracts the liquid-glass
aesthetic and the interactive near-black background from the reference build and
turns EVERY part of them into live controls - then exports the result as real,
reusable scripts.

The trick: the app's own chrome is built from the exact primitives being edited.
Drag the blur slider and the inspector you are dragging it in blurs. The whole
app is the preview.

## v1.1.0 highlights

- **Infinite canvas** - pan (drag empty space / scroll), zoom (ctrl+scroll or
  the bottom bar, click the % to reset), fit-all, grid snapping, and a
  collapsible **Navigator** minimap (bottom left).
- **Icon library** - 36,769 inline currentColor SVG icons across 11 sets
  (lazy-loaded from `frontend/public/icons/`, licenses per set in the
  manifest). Search, click to add as a named glyph, upload/paste your own
  SVGs. Naming a glyph like a builtin (`download`, `play`, ...) reskins that
  icon across the app and the exports.
- **Custom panels** - add a "Custom" element and design its rows (icon,
  label, control) in the Stage section.
- **Background** - import cell patterns (SVG path), create polygon/star
  influence shapes, and put an image layer behind the lattice (fit, opacity,
  blur, brightness, hue).
- **Palette tools** - derive accent2 or a full palette from one base color;
  every inspector section has save/apply/delete presets.
- **Kit library** - the `kits/` folder in this repo is a live library: save
  the current theme into it, open kits from it (dev server serves it at
  `/api/kits`).
- **MCP** - `mcp/` contains `themeanizor-mcp-server` (stdio): agents can
  list kits, pull `theme.json`/`tokens.css`/`glass.css`/`background.js`/
  `icons.js`/`AGENT_README.md`, and save kits back. Sample config in
  `.mcp.json`; see `mcp/README.md`.

## What you can design

- Liquid glass material: tint + opacity, backdrop blur/saturation/brightness,
  hairline rim (width + 3-stop alphas), specular sheen, drop shadow
  (offset/blur/strength), inner glow, corner radius and shape (rounded / pill /
  sharp / asymmetric scoop).
- Interactive background: pattern (rounded cells / dots / crosses / lines /
  diamonds), cell size/gap/corner/stroke, fill vs stroke, pointer effect radius
  AND effect-area shape (circle / square / diamond / ellipses), trail behavior
  (fade with attack+release / directional comet / one-shot pulse), pointer
  follow easing, per-cell jitter, intensities and cursor wash.
- Typography: family (presets or custom stack), base size, title scale, weights,
  kerning for body and titles, line height, uppercase titles, title effects
  (glow / gradient / underline).
- Icons (inline currentColor SVG, like icolab): size, stroke width, color source
  (inherit / accent / custom), placement in buttons (left/right/top/icon-only),
  icon-label gap, and an optional plate (fill, outline, rounding) behind icons.
- Panel anatomy: header on/off, collapse + close buttons, divider, title
  alignment, header height, body padding, row gap, row style (inset / outlined /
  flat), control rounding.
- Stage: position real elements - specimen panels, iframe windows, images,
  video clips, audio clips with live editable waveform styles (bars / mirrored /
  line, bar width/gap/rounding, color), and text notes. Drag by the header,
  resize from the corner grip. Layout persists and exports.

## Export ("the whole point")

The Export panel (or the header button) produces a theme kit:

| file | purpose |
| --- | --- |
| theme.json | full machine-readable design spec (re-importable) |
| tokens.css | every design token as CSS custom properties |
| glass.css | the liquid-glass primitive + panel/button/row/icon classes |
| background.js | standalone ES module of the interactive background, your physics inlined |
| icons.js | the currentColor SVG icon pack with your defaults |
| demo.html | one self-contained file reproducing the designed UI + layout |
| AGENT_README.md | a brief written for the next LLM/agent: use this as the exact scaffold |

Hand the kit (or just demo.html + theme.json) to a coding agent and it starts
from the precise UI/UX you designed.

## Run

```
./themeanizor_oc_install     # installs frontend deps (npm)
./themeanizor                # boots the Vite dev server (port 5180)
```

Windows: `themeanizor_oc_install.bat` then `themeanizor.bat`.

## Layout

```
frontend/src/
├── engine/            # headless: spec, undo/redo, events, exporters (no DOM)
│   └── export/        # tokens.css / glass.css / background.js / icons.js /
│                      # demo.html / AGENT_README.md generators + zip writer
├── extensions/        # one folder per inspector section + registry
├── ui/                # shell, stage, inspector, controls, live background
└── lib/               # shared glyphs + waveform helpers
```

Notes: zero runtime dependencies (dev deps: vite, typescript). Theme state
autosaves to localStorage. Media loaded from local files uses blob URLs, which
work live but cannot be embedded in exports - paste a URL to make them
exportable.

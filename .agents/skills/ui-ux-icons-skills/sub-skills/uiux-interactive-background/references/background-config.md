# Background Configuration Reference

Every knob in `DEFAULT_CONFIG` / `theme.json.background`, what it does, and
how the drawing works. Matches themeanizor v1.1.3 (live renderer and
exported module are twins).

## Grid and cells

- `cell` px · grid pitch (distance between cell origins).
- `inset` px · gap between cells (cell draw size = cell - inset*2 region).
- `corner` px · cell corner radius (where the pattern supports it).
- `lineWidth` px · stroke width for stroked patterns.
- `fillCells` bool · fill instead of stroke, for patterns that support fill.

## Patterns (`pattern`)

Builtins: `cells` (rounded squares), `dots`, `crosses`, `lines`,
`diamonds`, `hexagons`, `triangles`, `rings`, `chevrons`, `slashes`,
`asterisks`, `waves`.

- Respect `fillCells`: cells, dots, diamonds, hexagons, triangles, rings.
- Stroke-only (fillCells ignored): crosses, lines, chevrons, slashes,
  asterisks, waves.

Custom: `pattern: "custom:<id>"` with a matching entry in
`customPatterns: [{ id, name, path }]`. `path` is one SVG path `d` string
authored in a 24x24 coordinate space; it is compiled to a Path2D, cached by
id, scaled from the 24 grid to the cell size, and stroked with lineWidth
compensated by 1/scale so weight stays optically constant. Icon-set paths
(same 24 grid) drop straight in; see the icon librarian for sourcing.

## Influence area (`radius`, `shape`)

- `radius` px · how far from the pointer cells react.
- `shape` builtins: `circle`, `square`, `diamond`, `ellipse-h`,
  `ellipse-v` (distance metrics; ellipses stretch the field).
- Custom: `shape: "custom:<id>"` with
  `customShapes: [{ id, name, sides 3..16, star 0.2..1, rotation deg }]`.
  Distance is computed against a regular polygon (star = 1) or a star
  (inner radius ratio < 1), rotated by `rotation`.

## Trails (`trail`) and envelope

- `fade` · classic envelope: cells brighten at `attack` (0..1 per frame
  step toward target) and decay at `release` (0..0.4).
- `comet` · directional streak behind pointer motion (a short trail buffer
  feeds extra energy along the movement vector).
- `pulse` · one-shot ripple on entry rather than a held field.
- `follow` 0..1 · pointer easing; the effective pointer lerps toward the
  real cursor (1 = locked, low values feel liquid).
- `jitter` 0..1 · per-cell brightness variance from a deterministic hash
  (breaks up uniformity; 0 = perfectly even).
- `strokeAlpha` 0..1 · max alpha of a lit cell.
- `washAlpha` 0..0.2 · a soft radial wash under the cursor on top of the
  lattice.

## Master switch and image layer (v1.1.3)

- `enabled` bool · false idles the frame loop and hides the canvas (both
  live and exported). Use for reduced-motion paths.
- `image` `{ src, fit: cover|contain|tile, opacity, blur px, brightness
  0.2..2, hue -180..180 }` · an image drawn behind the lattice inside the
  same layer. `""` src = none. `blob:` srcs are live-session only and are
  stripped from exported configs; use URLs or data: URIs to make an image
  exportable (the GUI caps embedded background images at 2.5MB because
  section presets live in localStorage).

## Color

Lattice and wash use the accent: the module resolves `--accent` from
`documentElement` computed style (supports `#rgb`, `#rrggbb`, `rgb()/rgba()`)
with the kit's accent baked as fallback. There is no per-cell color config;
color identity is a token concern by design.

## Performance profile

- devicePixelRatio capped at 2; canvas resized on window resize.
- Cell state lives in a sparse Map keyed by grid index; untouched cells
  cost nothing.
- Pointer handling is passive; the layer never intercepts events.
- The loop is a single rAF; with `enabled: false` it parks. If profiling
  shows cost, the first levers are `cell` up (fewer cells), `radius` down,
  and `jitter`/`washAlpha` are free.

## Tuning vocabulary (for design conversations)

Snappy arcade: attack 0.3+, release 0.1+, follow 0.5+, trail fade.
Liquid/luxurious: attack ~0.08, release ~0.015, follow ~0.12 to 0.2, trail
comet (the orange-hollow kit ships 0.08 / 0.015 / 0.14, comet, radius 330,
circle). Ambient pulse: trail pulse with low washAlpha. Keep strokeAlpha
at or below 0.7 over near-black backgrounds to avoid banding.

# ThemeSpec Reference (theme.json)

The full field catalog, from themeanizor v1.1.3 `engine/spec.ts`. A spec is
deep-merged over defaults (`migrateSpec`): plain objects merge, arrays and
scalars replace, unknown fields are ignored. Persisted app key:
`themeanizor-spec-v1`. Defaults below in parentheses.

## meta

- `name` string ("untitled-theme") · kit name; slugified (`[a-z0-9-]`) for
  folder and zip names.

## colors

- `bg` ("#000000") · page background behind everything.
- `bloom` 0..0.2 (0.06) · accent bloom strength in the page corners.
- `text` ("#f2f4f8"), `textMuted` ("#9aa1b2") · body and muted text.
- `accent` ("#4f8cff"), `accent2` ("#6aa5ff") · primary and secondary
  accents. Accent also drives the background lattice color and
  `--accent-glow` / `--accent-soft` / `--accent-contrast` derivations.

## glass (the material)

- `tint` ("#101116"), `tintAlpha` 0..1 (0.38) · smoke fill color and
  opacity (`--glass-bg`).
- `blur` px (36), `saturate` % (190), `brightness` 0.8..1.4 (1.08) ·
  backdrop-filter stack.
- `radius` px (14), `shape` `rounded|pill|sharp|scoop` ("rounded") · corner
  rounding and silhouette (scoop = asymmetric).
- `rimWidth` px (1), `rimTop`/`rimMid`/`rimBottom` 0..1 alphas
  (0.32/0.07/0.02) · the hairline gradient rim.
- `sheen` 0..0.3 (0.075) · top specular alpha.
- `shadowY` px (24), `shadowBlur` px (60), `shadowAlpha` 0..1 (0.65) · drop
  shadow.
- `innerGlow` 0..0.3 (0.1) · inset top highlight.

## background (the interactive lattice)

- `enabled` bool (true) · master switch; when false the module idles and
  hides the canvas.
- `pattern` ("cells") · builtin
  `cells|dots|crosses|lines|diamonds|hexagons|triangles|rings|chevrons|slashes|asterisks|waves`
  or `custom:<id>` referencing `customPatterns`.
- `cell` px (56) grid pitch, `inset` px (3) gap, `corner` px (10) cell
  radius, `lineWidth` px (1) stroke, `fillCells` bool (false) fill instead
  of stroke. Note: hexagons/triangles/rings respect `fillCells`;
  crosses/lines/chevrons/slashes/asterisks/waves are stroke-only.
- `radius` px (320) pointer influence radius; `shape`
  `circle|square|diamond|ellipse-h|ellipse-v` or `custom:<id>` referencing
  `customShapes`.
- `trail` `fade|comet|pulse` ("fade") · fade = attack/release envelope,
  comet = directional streak, pulse = one-shot ripple.
- `attack` 0..1 (0.16) light-up speed, `release` 0..0.4 (0.035) fade speed,
  `follow` 0..1 (0.12) pointer easing (1 = locked), `jitter` 0..1 (0.55)
  per-cell brightness variance, `strokeAlpha` 0..1 (0.55) lit-cell alpha,
  `washAlpha` 0..0.2 (0.045) radial cursor wash.
- `customPatterns` [] of `{ id, name, path }` · SVG path `d` on a 24x24
  grid, drawn per cell.
- `customShapes` [] of `{ id, name, sides 3..16, star 0.2..1, rotation
  deg }` · polygon or star influence area (star 1 = regular polygon).
- `image` `{ src, fit cover|contain|tile, opacity 0..1, blur px,
  brightness 0.2..2, hue -180..180 }` (src "" = none) · image layer behind
  the lattice. `blob:` srcs work live only and are stripped from exports.

## type

- `family` (Inter stack), `mono` (JetBrains Mono stack) · font stacks
  emitted verbatim into `--font-ui` / `--font-mono`.
- `baseSize` px (13.5), `scale` (1.18) title = base * scale.
- `titleWeight` (600), `bodyWeight` (400).
- `kerning` em (0) body letter-spacing, `titleKerning` em (0.01).
- `lineHeight` (1.45).
- `uppercaseTitles` bool (false) -> `data-tt`.
- `titleEffect` `none|glow|gradient|underline` ("none") ->
  `data-title-effect`.

## icons

- `size` px (18), `stroke` (1.6) · svg stroke-width for line sets.
- `colorMode` `inherit|accent|custom` ("inherit") -> `--icon-color`
  (currentColor, the accent, or `custom`).
- `custom` ("#8a7dff") · used when colorMode is custom.
- `placement` `left|right|top|only` ("left") -> `data-icon-placement`.
- `gap` px (8) icon-to-label spacing.
- `plate` bool (false) -> `data-icon-plate`; `plateAlpha` (0.07) fill,
  `plateOutline` (0.1) outline alpha, `plateRadius` px (8).
- `customGlyphs` [] of `{ name, body, w, h }` · inner SVG markup,
  currentColor, per-glyph viewBox, normally 24-box. Names colliding with
  builtins OVERRIDE them (reskinning `download`, `play`, etc. everywhere).
  `icon_search.py pack --format customGlyphs` emits these ready to paste.

## panel

- `padding` px (14) body padding, `rowGap` px (10), `headerHeight` px (44).
- `showHeader` / `showCollapse` / `showClose` / `headerDivider` bools (all
  true) -> the matching `data-*` attributes.
- `titleAlign` `left|center` ("left").
- `rowStyle` `flat|inset|outlined` ("inset") -> `data-row-style`.
- `controlRadius` px (10) -> `--radius-ctl` for buttons and inputs.

## stage

- `elements` [] of StageElement `{ id, kind, title, src, x, y, w, h, z,
  wave?, text?, rows? }`.
  - `kind` `specimen|iframe|image|video|audio|note|custom`.
  - `wave` (audio only) `{ style bars|mirror|line, barW, gap, round,
    colorMode accent|custom, custom }`.
  - `text` (note only) plain text content.
  - `rows` (custom panels only) [] of `{ icon glyphName, label, control
    none|button|toggle|slider|chips|text }`.
  - Spawn sizes the GUI uses: specimen 380x430, custom 340x300, image
    440x320, video 480x330, audio 360x168, iframe 520x380, note 320x190.
- `view` `{ x, y, zoom 0.2..4, snap, snapStep }` · canvas pan/zoom;
  irrelevant to exports, never undo-recorded in the app.

## Derivations worth knowing (tokens.ts)

- `--accent-contrast` = near-black or white by accent luminance (threshold
  0.55).
- `--glass-shadow` is a five-part stack composed from shadowY/Blur/Alpha
  and innerGlow.
- `--fs-title` = round(baseSize * scale), weights and kerning map 1:1.
- The ten `data-*` attributes come from icons.placement/plate,
  panel.rowStyle/titleAlign/headerDivider/showHeader/showCollapse/showClose,
  type.titleEffect, type.uppercaseTitles.

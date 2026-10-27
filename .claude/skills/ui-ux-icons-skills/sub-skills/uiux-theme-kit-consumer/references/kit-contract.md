# The Theme Kit Contract

Everything a build must know to wear a kit. Facts below are taken from the
themeanizor v1.1.3 exporters and the bundled orange-hollow example kit.

## The seven files and load order

| # | File | Role | Use |
| --- | --- | --- | --- |
| 1 | `theme.json` | Full machine-readable spec; source of truth; re-importable into themeanizor | Read values from it; never derive styling by eye |
| 2 | `tokens.css` | Every design token as CSS custom properties on `:root` (plus `color-scheme: dark`) | Load FIRST. Override variables to retheme |
| 3 | `glass.css` | `.glass` primitive + `tz-*` component classes, all var-driven and `data-*`-keyed | Load after tokens.css. Reuse for every component |
| 4 | `background.js` | Dependency-free ES module; designed physics inlined as `DEFAULT_CONFIG` | `import { mountBackground } from "./background.js"; mountBackground(document.body);` returns a dispose fn |
| 5 | `icons.js` | Inline currentColor SVG pack with themed defaults | `import { icon } from "./icons.js"; el.innerHTML = icon("download");` prefer omitting size/stroke so icon tokens govern centrally |
| 6 | `demo.html` | Self-contained page: tokens + glass + background + the designed panels at their exact stage positions | Open it: it IS the acceptance target |
| 7 | `AGENT_README.md` | Integration brief aimed at coding agents, with the kit-specific physics stated | Read first on handover |

Minimal page skeleton:

```html
<html data-icon-placement="left" data-icon-plate="0" data-row-style="inset"
      data-title-align="left" data-title-effect="glow" data-tt="up"
      data-hdr-divider="1" data-show-header="1" data-show-collapse="1"
      data-show-close="1">
<head>
  <link rel="stylesheet" href="tokens.css">
  <link rel="stylesheet" href="glass.css">
</head>
<body class="tz-scope">
  <main style="position: relative; z-index: 1;">...</main>
  <script type="module">
    import { mountBackground } from "./background.js";
    mountBackground(document.body);
  </script>
</body>
</html>
```

Copy the exact attribute values from the kit's `demo.html` `<html>` tag;
they encode the design.

## The data attributes on `<html>` (glass.css keys off these)

| Attribute | Values | Governs |
| --- | --- | --- |
| `data-icon-placement` | `left` `right` `top` `only` | Icon position inside `.tz-btn` (only = hide labels) |
| `data-icon-plate` | `0` `1` | Chip plate behind icons in buttons and panel headers |
| `data-row-style` | `inset` `outlined` `flat` | `.tz-row` treatment |
| `data-title-align` | `left` `center` | Panel title alignment |
| `data-title-effect` | `none` `glow` `gradient` `underline` | Panel title effect |
| `data-tt` | `up` `none` | Uppercase panel titles |
| `data-hdr-divider` | `0` `1` | Hairline under panel headers |
| `data-show-header` | `0` `1` | Panel headers rendered at all |
| `data-show-collapse` | `0` `1` | Collapse button in headers |
| `data-show-close` | `0` `1` | Close button in headers |

## Class inventory (from glass.css)

- `.tz-scope` · typography scope; put on `body` or the app container
  (font family/size/weight, line height, letter spacing, text color).
- `.glass` · the liquid-glass primitive. Three layers: the element (tint
  fill + backdrop blur/saturate/brightness + the shadow stack), `::before`
  (hairline gradient rim via the padding + mask-composite trick), `::after`
  (top specular sheen). Both pseudo layers are `pointer-events: none`.
- `.tz-panel` > `.tz-panel-hd` (with `.tz-panel-title`, `.tz-hd-btn` for
  collapse/close) > `.tz-panel-bd` · panel anatomy. Combine as
  `class="glass tz-panel"`.
- `.tz-row` with `.tz-row-label` · a control row inside a panel body.
- `.tz-group-title` · a section label between row groups.
- `.tz-btn` · button (uses `.icon` + label; placement per data attribute).
- `.tz-chip` · small selectable chip.
- `.tz-toggle`, `.tz-range`, `.tz-text`, `.tz-mini` · control primitives.
- `.icon` · inline-flex icon slot; `.icon svg` is sized by `--icon-size`
  and stroked by `--icon-stroke`.

Compose these; do not fork them. A new component is a new arrangement of
these classes plus tokens, not new CSS with literals.

## Token inventory (tokens.css `:root`)

Colors and surfaces: `--bg` `--bg-elev` `--text` `--text-muted`
`--text-faint` `--border` `--border-strong` `--bloom` `--accent`
`--accent-2` `--accent-contrast` `--accent-glow` `--accent-soft`.

Glass material: `--glass-bg` `--glass-bg-2` `--glass-hover`
`--glass-border` `--glass-rim-top` `--glass-rim-mid` `--glass-rim-bottom`
`--glass-rim-w` `--glass-sheen` `--glass-shadow` `--glass-blur`
`--glass-saturate` `--glass-brightness`.

Geometry and type: `--radius` `--radius-ctl` `--font-ui` `--font-mono`
`--fs-base` `--fs-title` `--w-title` `--w-body` `--ls` `--ls-title` `--lh`.

Icons and panel: `--icon-size` `--icon-stroke` `--icon-color` `--icon-gap`
`--icon-plate-bg` `--icon-plate-outline` `--icon-plate-r` `--panel-pad`
`--row-gap` `--header-h`.

Motion: `--ease` `--dur`.

`--accent-contrast` is auto-derived from accent luminance at export;
`--icon-color` is `currentColor`, a literal accent, or a custom color
depending on the spec's `icons.colorMode`.

## The z model

`background.js` creates a `position: fixed; inset: 0; z-index: 0;
pointer-events: none` layer with a canvas, prepended to `body`. Every piece
of UI must create stacking above it (`position: relative/absolute` with
`z-index >= 1`). The glass effect depends on this: `.glass` panels
backdrop-filter whatever sits beneath them, including the animated canvas.

## Background physics are design decisions

`DEFAULT_CONFIG` inside `background.js` is the designed physics (pattern,
cell metrics, influence radius and shape, trail mode, attack/release,
follow easing, jitter, alphas, plus `enabled`, custom patterns/shapes, and
the optional image layer in v1.1.3 exports). Do not retune them during
integration; overrides via `mountBackground(host, { ... })` exist for
functional needs (for example `enabled: false` on a reduced-motion path),
not for taste. The module reads `--accent` live from the document, so
retheming the accent re-colors the lattice automatically.

## Media and src hygiene

Stage elements exported with `blob:` URLs (or "set src" markers in
demo.html) had local files at design time. Wire real URLs or data: URIs;
keep the frame styling. Never surface `data:`/`blob:` strings in visible
inputs; show placeholders.

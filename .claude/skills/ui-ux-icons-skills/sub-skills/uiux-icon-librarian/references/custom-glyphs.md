# Custom Glyphs

How glyphs work inside themes, kits, and app chrome, and the rules for
authoring new ones.

## The glyph model

A glyph is `{ name, body, w, h }`: `body` is inner SVG markup (no outer
`<svg>` tag), drawn with `currentColor`, on a viewBox of `0 0 w h`
(normally 24x24). `icons.js` wraps bodies at render time:

```html
<svg viewBox="0 0 24 24" width=".." height=".." fill="none"
     stroke="currentColor" stroke-width=".." stroke-linecap="round"
     stroke-linejoin="round" aria-hidden="true">BODY</svg>
```

Builtin chrome glyphs (43 in v1.1.3) are hand-authored line icons on the
24 grid with stroke widths inherited from the wrapper. Names include:
logo, undo, redo, download, upload, reset, chevron, chevronDown, close,
plus, check, trash, copy, move, palette, glass, grid, type, shapes, panel,
stage, cursor, image, video, audio, browser, note, play, sliders, export,
star, folder, search, wave, dot, minus, fit, map, library, save, refresh,
swatch, shape.

## Name collisions reskin builtins

Custom glyphs OVERRIDE builtins by name, on purpose. Adding a custom glyph
named `download` replaces the download icon across the app chrome and every
export. Use this to reskin a kit's whole icon voice; avoid it accidentally
(check the builtin list above before naming).

## Where custom glyphs live

- In a theme: `theme.json` -> `icons.customGlyphs` (array of the model
  above). `icon_search.py pack --format customGlyphs` emits paste-ready
  entries.
- In a standalone pack: `icon_search.py pack --format js` emits a
  self-contained module; `--format glyphs` emits entries to merge into an
  existing kit `icons.js` GLYPHS object (kit GLYPHS values are plain body
  strings for 24x24 builtins; non-24 customs carry per-glyph viewBoxes in
  the generated wrapper).

## Stroke normalization

Library bodies often hardcode `stroke-width="2"` per element. themeanizor's
`normalizeBody` and `icon_search.py` strip those by default so the theme's
`--icon-stroke` governs weight uniformly ("adapt stroke to theme"). Keep
them (`--keep-stroke`) when:

- the set is fill-based or duotone and the strokes are part of the drawing;
- a specific icon uses mixed weights deliberately.

Fill conventions are preserved either way; only stroke-width attrs are
touched.

## Authoring a glyph from scratch (when the library truly lacks it)

- Draw on a 24x24 grid, stroke-first, no fills unless intentional
  (`fill="currentColor" stroke="none"` per element for solid dots).
- Use only `currentColor`; never literal colors, never `<style>` blocks,
  never external refs.
- Keep bodies to paths/rects/circles/lines; no scripts, no images.
- Half-pixel endpoints (3.5, 20.5) keep 1px-ish strokes crisp at 16 to 24px
  render sizes, matching the builtin style.
- Test at `--icon-size` 16 and 24 with the theme's `--icon-stroke`.

## Custom background patterns share the grid

Background `customPatterns` paths are also authored on the 24x24 grid (a
single `d` string), which is why icon-set paths drop in as lattice cells.
See `uiux-interactive-background` for how they are drawn and scaled.

## SVG uploads

The apps accept pasted/uploaded SVGs: parsing extracts `{ body, w, h }`,
forces currentColor, and (optionally) strips stroke-widths. Reproduce the
same normalization when ingesting arbitrary SVGs via scripts: strip
`<svg>` wrapper, capture viewBox dimensions, replace literal fills/strokes
with currentColor, drop scripts/styles.

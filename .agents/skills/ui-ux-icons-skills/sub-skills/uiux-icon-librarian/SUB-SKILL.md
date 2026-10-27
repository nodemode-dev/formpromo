---
name: uiux-icon-librarian
description: "Find, extract, pack, and license icons from the bundled 40,302-icon IcoLab dataset (12 open-source sets), and manage custom glyphs. Use for any 'find me an icon', icon pack, SVG extraction, glyph reskinning, or icon licensing question."
---

# Icon Librarian

## Purpose

Source every icon from the bundled dataset instead of inventing SVGs or
adding icon-library dependencies. 40,302 icons across 12 sets, each stored
as a normalized currentColor body with style, category, and tags, readable
directly out of the bundled repo at `assets/repos/icolab/` (set files
stored gzipped there; the script reads them transparently).

## The tool

`scripts/icon_search.py` (stdlib only; defaults to the bundled repo's
dataset, or pass `--data <dir | repo-root | repo.zip>` / set `ICOLAB_DATA`):

```bash
python3 scripts/icon_search.py sets                       # 12 sets, licenses, counts, styles
python3 scripts/icon_search.py categories --set lucide    # facet counts
python3 scripts/icon_search.py search "arrow up" --set lucide --limit 10
python3 scripts/icon_search.py search "cloud" --style bold --category Weather
python3 scripts/icon_search.py get lucide:settings --size 24 --out settings.svg
python3 scripts/icon_search.py get lobehub:claude --color "#ff9448"
python3 scripts/icon_search.py pack lucide:settings lucide:search solar:cloud-bold \
    --rename solar:cloud-bold=cloud --out icons_pack.js
python3 scripts/icon_search.py pack lucide:rocket --format customGlyphs
```

- IDs are `set:name` (e.g. `lucide:settings`). Ranking matches the IcoLab
  MCP server: every query token must match name, category, or a tag; exact
  and prefix name matches first; `default` style gets a nudge.
- `pack --format js` emits an `icons.js`-compatible ES module (GLYPHS +
  `svg()` + `icon()`); `--format glyphs` emits raw GLYPHS entries to merge
  into an existing `icons.js`; `--format customGlyphs` emits the JSON array
  for a theme.json's `icons.customGlyphs`.
- Hardcoded `stroke-width` attrs are stripped by default so the theme's
  `--icon-stroke` (or the pack default) governs weight; pass
  `--keep-stroke` for fill/duotone sets where baked strokes are part of the
  drawing.

## Workflow

1. Load `references/icon-sets-licenses.md` once per job; record which sets
   are in play.
2. Search with one or two concrete words. Keep ONE set per UI (and one
   style within it) for coherence; pass `--set` to stay in the family.
3. Extract with `get` for one-offs; `pack` for anything wired into a build.
4. For glyphs that live inside a theme (including reskinning builtins like
   `download` or `play` by name collision), use `--format customGlyphs` and
   coordinate with `uiux-theme-kit-authoring`; read
   `references/custom-glyphs.md` for the naming and grid rules.
5. Put the license line for every used set in the final report.

## Rules

- Never invent an SVG freehand while the library is available; never add an
  icon npm package; never use emojis as icons.
- Bodies stay currentColor unless a baked color is explicitly required
  (`--color` exists for that case; note it, since the icon stops theming).
- Solar ships only with visible credit "Solar Icons by 480 Design"; LobeHub
  AI marks identify only the brand they depict. If credit is impossible,
  choose a different set.

## Common failure modes

- Multi-set icon soup in one UI (mismatched stroke weights and metaphors).
- Forgetting stroke stripping is default and wondering why a duotone body
  lost weight (use `--keep-stroke`).
- Shipping Solar or LobeHub without the obligation noted.
- Renaming a glyph in the pack but not where the UI calls `icon("...")`.

## Final response

Report the ids chosen (with set and style), the pack file emitted and its
format, rename map if any, and the license lines for every set used.

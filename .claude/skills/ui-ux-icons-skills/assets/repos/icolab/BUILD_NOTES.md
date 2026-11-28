# Build Notes - IcoLab

## What this is
A standalone TypeScript + Vite frontend that browses, searches, themes, and
organizes 36,769 icons across 11 sets, plus a companion MCP server so an agent
(Claude) can query the same library. Modeled on the lucide.dev gallery crossed
with a dense, categorized viewer, built as a real component app.

## v0.2.0 - what changed since v0.1.0
- **Rebranded IconLab → IcoLab** across code, data, scripts, and docs. Package
  is `icolab`; boot scripts are `icolab` / `icolab_oc_install`.
- **The custom set is now "Customized"** (was "NodeMode"). Every "nodemode"
  string was removed from the entire build - data, code, and UI. The old N-mark
  `logo` icon is renamed `custom-n-mark`. (Functional node-graph icons like
  `nodeHub` keep their descriptive names; those aren't branding.)
- **Categories + tags everywhere.** Each icon now carries a `category` and
  `tags`. Search matches across name/tag/category. Lucide uses its real upstream
  tags (`lucide-static/tags.json`, 1,746 icons); every set is auto-classified
  into ~28 categories by `tools/classify.mjs`; the Customized set keeps its
  original 28 category labels extracted from the source viewer.
- **Richer organization UI**: a category drill-down in the sidebar under the
  active set, plus category + style facet bars above the grid.
- **Multi-select**: grid cells have checkboxes (and Ctrl/Cmd/Shift-click); a
  docked selection bar adds all selected icons to a group (new or existing) at
  once.
- **Layout**: header condensed to a single row (brand + stats left, controls
  right); search moved into the gallery's top-right.
- **UI fixes** from feedback: N-mark rotated 45°; BG segment got a subtle orange
  gradient container + drop-shadows behind each swatch; search icon padding and
  the clear (X) button alignment fixed.
- **MCP server** added under `mcp/`.
- **UI refinements (post-review):** wider gallery search bar (560px); category
  drill-down removed from the sidebar (the category facet bar above the grid
  stays); the toolbar gradient now applies uniformly to every control (size, BG,
  color, stroke, theme) and is tied to the selected icon color via a live
  `--gradient-accent` variable (falls back to `--accent`); default icon color is
  `#F3710D`; clicking the light/dark toggle also resets the preview background to
  the app surface.

## Architecture
- Engine (`src/engine/`): headless, DOM-free. Manifest, lazy per-set loading,
  search/filter (name + tag + category + style + category-filter), category
  faceting, group CRUD, multi-select state, localStorage persistence
  (keys namespaced `icolab.*`, in-memory fallback).
- UI (`src/ui/`): condensed header, sidebar (sets + category drill-down +
  groups), gallery search, facet bars, incremental grid with multi-select,
  detail drawer, selection bar. Depends on the engine; engine never on UI.
- Extensions (`src/extensions/`): registry + `starter-groups` example that seeds
  two groups on first run. Features attach by registering a module.
- MCP (`mcp/`): a stdio Python server (FastMCP) reading `public/data/`.

## Data pipeline
- `tools/build-data.mjs` reads the installed `@iconify-json/*` packages +
  `@lobehub/icons-static-svg` + `lucide-static` (for tags) + your
  `custom-index.ts`, normalizes each icon to
  `[name, body, w, h, style, category, tags]` with a `currentColor` body, and
  writes one JSON per set + a `manifest.json` into `public/data/`.
- `tools/classify.mjs` is the keyword category classifier (~28 categories) used
  for all sets except Customized (which keeps its source-viewer labels).
- Output is ~30 MB across 13 files; each set is fetched only when first viewed,
  so the initial JS bundle is ~40 KB (12 KB gzip).

## The 10 chosen sets (+ 2 extra) and why
Selected for permissive/open license, breadth, active maintenance, and
`currentColor`-clean geometry. Counts are post-normalize.

1. Lucide (ISC, 2023) - reference set; the brief's primary requirement. Real tags.
2. Tabler (MIT, 6378) - largest consistent line set.
3. Phosphor (MIT, 9198) - six weights.
4. Bootstrap Icons (MIT, 2090) - ubiquitous.
5. Heroicons (MIT, 1297) - Tailwind team; outline/solid/mini.
6. Iconoir (MIT, 2020) - premium line aesthetic.
7. Remix Icon (3244) - removed: the bundled copy carried icons released under the Remix Icon License v1.0, not Apache-2.0.
8. Solar (CC BY 4.0, 7410) - 7 styles incl. duotone/broken. Attribution required.
9. Boxicons (MIT, 2423) - broad general-purpose.
10. Myna UI (MIT, 2888) - modern line set.
Plus: LobeHub AI (MIT collection, 903) - AI/LLM brand logos; Brand marks (from LobeHub and Lucide) (`customized`, 139)  - 
your uploaded custom icons, folded in as a first-class set; only those whose path data matches LobeHub or Lucide are kept (`tools/custom-keep.json`).

## Dependency-licensing determination (per project policy)
- Distributed static frontend → strict side of policy.
- Runtime deps: none. Build-time only: `vite` (^6.4.3), `typescript` (MIT).
  Vite is pinned to 6.4.3+ specifically so the bundled esbuild is ≥0.25  - 
  earlier Vite 5 pulled a vulnerable esbuild (GHSA-67mh-4wv8-2f99). `npm audit`
  reports 0 vulnerabilities on a fresh install. Vite 6.4.3 keeps the broadest
  Node support (18/20/22), avoiding the Node 20.19+ floor that Vite 7 imposes.
- MCP server dep: `mcp[cli]` (MIT), isolated in its own venv.
- Bundled *assets* (icon JSON): all permissive except two flags  - 
  - Solar is **CC BY 4.0** → attribution obligation (see LICENSES.md).
  - LobeHub SVGs are MIT, but the marks are **trademarks** → nominative use only.
- No GPL/AGPL/LGPL anywhere.

## No-flash / no-flicker measures
- Theme + accent applied inline in `<head>` before first paint (index.html).
- Fixed CSS-grid shell (header / sidebar / main); no reflow on load.
- Grid cells have a fixed footprint; batches append via IntersectionObserver so
  painted rows never shift. `content-visibility: auto` skips offscreen cells.
- Loading state shows only when the active set isn't cached; cached sets skip it.
- `prefers-reduced-motion` respected.

## MCP server (mcp/)
- Archetype: data/API wrapper (no in-app bridge). stdio transport, loopback,
  read-only. Reads the same `public/data/*.json` as the app.
- Tools: `list_icon_sets`, `list_categories`, `search_icons` (name/tag/category
  search + set/style/category filters, ranked), `get_icon_svg` (full markup by
  id, optional size + baked color). Plus a `find_icons_for_build` strategy
  prompt.
- Never logs to stdout (protocol channel); diagnostics to stderr. Errors return
  in-result with recovery hints and "did you mean" suggestions.
- Verified end-to-end with a stdio client (`mcp/test_client.py`): all tools
  work, tag search resolves, licensing carries through per icon.

## Next steps (not yet built)
- Drag-to-reorder icons within a group; drag between groups.
- Per-group export as an SVG sprite / icon-font / TS module.
- URL state (shareable deep links to a set + query + category).
- MCP: a `get_many_svgs` batch tool and optional resource_links for large pulls.

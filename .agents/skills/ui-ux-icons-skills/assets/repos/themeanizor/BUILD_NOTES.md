# BUILD_NOTES

## v1.1.3 - uploads persist: base64 media + IndexedDB
- **Uploads embed as base64 data URIs** (image <= 8MB, audio <= 12MB,
  video <= 20MB; over-cap falls back to a session blob with an honest
  warning). Embedded media lives in the spec, so it survives reloads, rides
  in theme.json, appears in demo.html, round-trips through the kit library
  and the MCP server, and comes back exactly as designed when a kit is
  reopened. Background image upload shares the reader (2.5MB cap kept  - 
  bg images can also land in localStorage section presets).
- **Persistence moved to IndexedDB** (lib/store.ts kv wrapper): localStorage
  cannot hold media-bearing specs (~5MB quota). IDB is the source of truth;
  a localStorage mirror is kept only for specs under 3.5MB (fallback +
  migration path for pre-1.1.3 saves). Engine.create() is the new async
  factory (main.ts top-level awaits it; build target -> es2022); writes are
  debounced 250ms with a pagehide flush.
- **History made media-safe**: snapshots switched from JSON string
  round-trips to structuredClone objects - immutable base64 strings are
  shared across the (up to 120) history steps instead of copied, keeping
  undo/redo fast and memory flat.
- Src inputs in the Stage section show a placeholder for embedded uploads
  instead of dumping megabytes of base64 into the field.
- Verified: filechooser-driven uploads embed and render for image + audio;
  6MB image embeds (7.8MB base64), 30 history-recorded edits stay ~1.1s,
  localStorage mirror correctly skipped, media survives reload via IDB and
  a full kit save -> reset -> open round-trip; demo.html carries the data
  URI; undo/redo intact; all three prior suites (28 + 11 + 6) green.

## v1.1.2 - true liquid-glass inspector
- The inspector was a flex SIBLING of the stage, and .stage has
  overflow:hidden - so elements dragged toward the right column were clipped
  at the boundary and the inspector glass had nothing behind it to sample.
- Now the stage spans the full content width and the inspector floats above
  it (position:absolute, z-index 40) in its own stacking layer; .stage gets
  z-index:0 so element z can never climb above the column. Panels dragged
  under the inspector render beneath the glass and are picked up by the
  backdrop-filter - blurred, saturated, exactly like every other surface.
- New usableRect() (stage minus the --inspector-w strip, a .content CSS var
  zeroed in the stacked <=900px layout, where the inspector reverts to
  static) drives spawn centering, fit-all, bar zoom centering, and the
  navigator's viewport window, so all canvas math keys off the area you
  actually see.
- Verified: pixel-diff proof - a red panel moved behind an inspector panel
  shifts 98% of sampled glass pixels (red avg 17 -> 117) while the inspector
  stays clickable above it; spawn + canvas bar center in the uncovered area;
  both prior suites (28 + 11 checks) green, tsc/build clean.

## v1.1.1 - no-flash incremental rendering, background switch, 7 new patterns
- **Incremental stage + inspector rendering.** "elements" events now carry
  {id, op: add|remove|update}; the stage builds/removes/replaces only that
  one element node (per-element disposer map), and the inspector rebuilds
  only sections that opt in (rebuildOnElements - currently just Stage).
  Editing a custom panel's rows, renaming, or setting a src no longer
  re-renders the whole canvas or the whole inspector column: playing video,
  audio, and loaded iframes elsewhere are untouched, and there is no flash.
  Full re-render still happens on "replace" (undo/redo/import/reset), where
  everything genuinely changed.
- **Interactive background switch.** spec.background.enabled (default true,
  deep-merge migration) with a toggle at the top of Background FX. Off hides
  the lattice canvas, clears cell state, and idles the frame loop; the image
  layer stays (it has its own Clear). Applied at mount too, so a saved
  disabled state loads correctly. Exported background.js honors enabled.
- **7 new builtin cell patterns**: hexagons, triangles, rings, chevrons,
  slashes, asterisks, waves - in the Pattern dropdown, the live renderer,
  and the exported twin (identical drawing code kept in step).
- Verified: tsc clean, 12-check no-flash/pattern suite green (marked-node
  identity proves video + inspector survive other panels' edits), hexagon
  lattice draws real pixels, exported twin imports in node with
  enabled+hexagons baked in, full 28-check v1.1.0 regression suite green.

## v1.1.0 - infinite canvas, icon library, MCP, kit library
- **Infinite canvas**: elements live in world coords inside .stage-world;
  wheel pans, ctrl/cmd+wheel zooms to cursor (0.2x-4x), dragging empty canvas
  pans. View state persists in spec.stage.view but stays OUT of undo history
  (engine.setView + new "view" event).
- **Canvas bar** (bottom center, glass): zoom out / % (click = 100%) / zoom
  in / fit-all, and the grid-snap toggle (8px default, spec.stage.view.snap).
- **Navigator** (bottom left): collapsible live minimap; elements as accent
  rects, viewport as outline; click/drag to move the view.
- **Element spawning fixed**: standardized per-kind sizes (ELEMENT_SIZES),
  spawn centered in the CURRENT viewport with cascade offset, z = max+1.
- **Media loads immediately**: Engine.updateElement now routes structural
  patches (src/title/rows/wave) to the "elements" rebuild event; geometry and
  note text stay on the in-place "change" path.
- **Background FX**: importable cell patterns (SVG path on a 24-grid, via
  file or paste; "custom:<id>" in spec.background.customPatterns); new
  influence shapes as regular polygons/stars (sides/star-depth/rotation
  sliders); optional background image layer (upload<=2.5MB as data URI, URL,
  fit cover/contain/tile, opacity/blur/brightness/hue). Exported
  background.js twin updated in step (blob: srcs stripped from exports).
- **Colors**: "Derive from accent" generates accent2 (Accents) or the whole
  bg/text/muted/glass-tint family (Full palette) from one base color via HSL.
- **Per-section presets**: every section has a preset bar (save/apply/delete,
  localStorage library themeanizor-presets-v1, survives theme resets).
- **Icon library**: the icolab dataset (11 sets, 36,769 icons, 22MB lazy
  JSON under public/icons/) with search by name/keywords, per-set loading,
  add-as-glyph (optionally stripping stroke-width so --icon-stroke applies),
  SVG upload/paste. Custom glyphs live in spec.icons.customGlyphs, override
  builtins by name (reskin the app), and ship in icons.js + demo.html.
  Set licenses are recorded per-set in public/icons/manifest.json.
- **Custom panels**: new "custom" stage element; design rows (glyph, label,
  control: button/toggle/slider/chips/text) in the Stage section.
- **Kit library**: <repo>/kits folder served by a vite dev middleware
  (/api/kits list/read/write/delete, filename whitelist + id sanitizing);
  panel lists/opens/saves/deletes kits; graceful message without the server.
- **MCP server** (mcp/): themeanizor-mcp-server, stdio, official SDK + zod.
  Tools: themeanizor_list_kits / _get_kit / _get_kit_file (readOnlyHint) /
  _save_kit (destructiveHint). Errors in-result with recovery text; stderr
  logging only; kit ids validated. Sample config in .mcp.json; KITS_DIR env.
- Fix: floating canvas chrome positioning (`.glass` position:relative was
  overriding the floaters at equal specificity; now scoped, and .content is
  the overlay's positioning context, keeping the inspector column clear).
- Verified: tsc clean, vite build clean, 28-check playwright suite green
  (spawn-in-view, instant media, zoom/pan/snap/fit, minimap, custom
  shape/pattern, bg image, derive palette, presets, icon search+add, custom
  panel rows, kit save/list/open, undo ignores view), MCP stdio smoke test
  (init, tools/list, kit round-trip, traversal guard), exported
  background.js/icons.js import clean in node with customs included.

## v1.0.1 - security + header fix
- Dependencies: vite ^5.4 -> ^8.1.5, typescript -> ^5.9.3. `npm audit`: 0
  vulnerabilities (was 1 moderate + 1 high via vite 5's bundled esbuild).
  Build + typecheck clean on vite 8.
- Header: `.ins-text { width:100% }` was overriding `.theme-name` at equal
  specificity, stretching the name input and wrapping the Export kit label.
  Now scoped as `.topbar .theme-name` (220px, shrinkable to 90px) and top
  buttons are flex:none. Also added `white-space: nowrap` to `.tz-btn` in the
  shared glass.css generator, so exported kits get non-wrapping buttons too.
- Verified headless: export label single-line at 1440px and 1100px viewports.


## v1.0.0 - initial build
Goal: standalone frontend-only UI/UX builder ("themeanizor") extracted from the
higgsfield-dam liquid-glass + interactive-background reference, with icolab's
inline currentColor SVG icon approach; design everything live, export as real
scripts.

Working:
- Engine (headless): ThemeSpec, path set/get, snapshot undo/redo with drag
  coalescing, transactions, element CRUD, localStorage persistence,
  import/export.
- Live theming: computeTheme() writes tokens to :root + data-attrs; the app
  chrome itself uses the exported glass.css text (injected at boot) so preview
  and export cannot drift.
- Interactive background: 5 patterns, 5 influence-area shapes, 3 trail modes,
  full physics controls. Exported twin: engine/export/backgroundjs.ts - KEEP IN
  STEP with ui/components/background.ts when changing renderer logic.
- Stage: draggable/resizable glass elements (specimen, iframe, image, video,
  audio + live waveform w/ editable style, note). Layout persists + exports.
- Export: per-file downloads + dependency-free store-only zip
  (engine/export/zip.ts). Kit: theme.json, tokens.css, glass.css,
  background.js, icons.js, demo.html, AGENT_README.md.

Licensing: zero runtime deps. Dev deps: vite (MIT), typescript (Apache-2.0)  - 
both permissive, build-time only, cleared.

Verified (headless Chromium + node):
- tsc strict + vite build clean; dev server boots on 5180.
- Live app: preset/slider/select/toggle edits, icon placement restack, drag +
  resize + add/remove elements, undo/redo (incl. drag coalescing), persistence.
  Zero console errors.
- Export engine: kit generated headlessly; zip validates (python zipfile);
  background.js and icons.js import clean in node; demo.html tag-balanced and
  renders standalone with working collapse/toggle interactivity + background.

Known limits / next steps:
- blob: media sources are design-time only (noted in UI + export).
- Audio decode is same-origin/CORS bound; falls back to synthetic peaks.
- Possible next: per-element theme overrides, more specimen variants,
  keyboard nudging of stage elements, spec versioning/migrations.

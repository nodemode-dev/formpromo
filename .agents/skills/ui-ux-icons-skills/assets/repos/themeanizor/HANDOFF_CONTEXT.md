# HANDOFF_CONTEXT.md · themeanizor · state as of v1.1.3

This document is the complete working context for continuing development of
**themeanizor** in a fresh session. Read it top to bottom before touching
code. It pairs with the repo zip (`themeanizor_v1.1.3.zip`); everything below
describes exactly what is in that zip.

---

## 1. What this project is

**themeanizor** is a standalone, frontend-only UI/UX theme designer
(vanilla TypeScript + Vite, port **5180**, zero runtime dependencies in the
frontend). The user designs a "liquid glass" dark theme visually, on an
infinite canvas, and exports a **theme kit**: a folder of generated files
that any project (or AI coding agent) can consume directly.

The signature trick: the app's own chrome is styled by the exact
`glassCss()` text it exports (injected at boot), so **preview equals
export**. Editing the theme restyles the editor itself, live.

Origin: extracted from two reference builds the user uploaded in earlier
sessions, `higgsfield-dam` (liquid-glass CSS plus the interactive near-black
cell-grid background) and `icolab` (inline currentColor SVG icon system and
the 40k icon dataset). The reference repos are NOT part of this repo.

A kit contains 7 files: `theme.json` (the full spec), `tokens.css`
(~50 CSS variables + data attributes), `glass.css` (component classes),
`background.js` (standalone interactive background module),
`icons.js` (inline SVG icon pack), `demo.html` (self-contained preview),
`AGENT_README.md` (integration guide aimed at coding agents).

## 2. Operating rules in force (do not drop these)

These conventions come from the user's dev-rules skill and were followed all
build long. A new session must keep following them:

- **SEDO / surgical edits**: prefer `str_replace`-style targeted patches;
  full-file rewrites only when a file is being redesigned.
- **Engine / UI split**: `src/engine/` is headless (no DOM except where
  browser APIs are the point); UI lives in `src/ui/`; features are
  self-registering extensions in `src/extensions/` (import side effect in
  `main.ts`).
- **No emojis anywhere** (code, markdown, UI copy). No icon-library
  dependencies: every icon is inline currentColor SVG from `lib/glyphs.ts`
  or the user's custom glyphs.
- **Versioned deliverables every turn**: bump `frontend/package.json`
  version, prepend a `BUILD_NOTES.md` entry, zip the repo (exclude
  `frontend/node_modules` and `mcp/node_modules`) to
  `/mnt/user-data/outputs/themeanizor_vX.Y.Z.zip`, present it.
- **Zero vulnerabilities policy**: `npm audit` must report 0 in both
  `frontend/` and `mcp/` before shipping.
- **Verify before shipping**: `npx tsc --noEmit`, `npm run build`, and the
  Playwright suites (section 10) must be green.
- **No DOM flash / no needless re-renders**: incremental rendering contract
  (section 6) is load-bearing; do not regress it.
- **Twin discipline**: the live background renderer and the exported
  background module are hand-kept in sync (section 7). Any change to one
  MUST be mirrored in the other in the same turn.

## 3. Repo layout

```
themeanizor/
  HANDOFF_CONTEXT.md          <- this file
  README.md                   product doc + v1.1.0 highlights section
  BUILD_NOTES.md              reverse-chronological engineering log (read it)
  .mcp.json                   sample MCP wiring (Claude Code style)
  themeanizor / themeanizor.bat            boot scripts (run dev server)
  themeanizor_oc_install / *.bat           install scripts (frontend + mcp)
  kits/                       the kit LIBRARY folder (README inside)
  mcp/                        MCP server (own package.json, server.mjs)
  frontend/
    vite.config.ts            port 5180 + kitsLibraryPlugin() middleware
    package.json              v1.1.3, devDeps only: vite ^8.1.5, ts ^5.9.3
    index.html
    public/icons/             40,302-icon dataset: manifest.json + 12 set-*.json (23MB)
    src/
      main.ts                 imports css, extensions (order matters), awaits Engine.create()
      engine/
        spec.ts               ThemeSpec model + defaults + migrateSpec deep merge
        index.ts              Engine class (state, history, persistence, elements, view)
        events.ts             Emitter; events: change | replace | elements | view
        history.ts            undo/redo, structuredClone snapshots, 700ms coalescing
        export/
          index.ts            buildKitFiles / buildKitZip / slugify
          tokens.ts           computeTheme -> tokens.css
          glasscss.ts         .glass primitive + tz-* component classes
          backgroundjs.ts     EXPORTED TWIN of the live background renderer
          iconsjs.ts          icon pack generator (builtins + custom glyphs)
          demohtml.ts         self-contained demo page generator
          readme.ts           AGENT_README.md generator
          zip.ts              hand-rolled STORE-method zip writer
      lib/
        glyphs.ts             builtin glyph set + resolveGlyph/glyphSvg (GlyphDef)
        iconlib.ts            icon dataset loading/search + SVG upload parsing
        media.ts              fileToDataUrl / importMedia (base64 embed caps)
        store.ts              IndexedDB kv wrapper (idbGet / idbSet)
        presets.ts            per-section preset library (localStorage)
        wavepeaks.ts          synthetic waveform peak generator
      ui/
        app.ts                shell: header, stage, inspector, canvas overlay, glyph sync
        theme/apply.ts        applies tokens + injects glassCss to the app itself
        icons/index.ts        icon()/fixedIcon() + custom glyph registry (setCustomGlyphs)
        components/
          header.ts           topbar: name, undo/redo/import/reset/export
          stage.ts            infinite canvas, elements, drag/resize, usableRect, fitView
          canvasbar.ts        bottom-center zoom bar + snap toggle
          navigator.ts        collapsible minimap
          inspector.ts        section host, selective rebuilds, preset bars
          presetbar.ts        generic save/apply/delete preset row
          controls.ts         slider/colorInput/selectInput/toggleInput/textInput/actionRow/chip/button
          waveform.ts         audio element waveform painter
          background.ts       LIVE interactive background renderer (twin of backgroundjs)
      styles/main.css         all app chrome CSS (see stacking notes, section 8)
      extensions/             one folder per inspector section (+ registry.ts)
        registry.ts           SectionExtension { id, title, glyph, order, presetPaths?, rebuildOnElements?, build }
        colors/  glass/  background/  typography/  icons-panel/
        icon-library/  panel-anatomy/  stage-elements/  kit-library/  export-panel/
```

Extension order in the inspector: colors 0, glass 1, background 2,
typography 3, icons-panel 4, icon-library 4.5, panel-anatomy 5,
stage-elements 6 (id "stage"), kit-library 7.5, export-panel (last).

## 4. The spec model (ThemeSpec, `engine/spec.ts`)

Persisted key: `themeanizor-spec-v1`. Top-level groups:

- `meta { name }`
- `colors { bg, bloom, text, textMuted, accent, accent2 }`
- `glass { tint, tintOpacity, blur, saturation, brightness, cornerShape,
  radius, rimWidth, rimTop, sheen, shadow... }` (see file for exact fields)
- `type { family, mono, baseSize, weight, headingWeight, tracking, lineHeight }`
- `icons { size, stroke, color, plateAlpha, plateOutline, plateRadius,
  customGlyphs: CustomGlyph[] }` where CustomGlyph = { name, body, w, h }
  (body is inner SVG markup, currentColor, per-glyph viewBox)
- `panel { padding, gap, headerHeight, titleCase, ... }`
- `background {`
  - `enabled` boolean (master switch for the lattice; image layer separate)
  - `pattern`: builtin `cells|dots|crosses|lines|diamonds|hexagons|triangles|
    rings|chevrons|slashes|asterisks|waves` or `"custom:<id>"`
  - `shape`: builtin `circle|square|diamond|ellipse-h|ellipse-v` or `"custom:<id>"`
  - `customPatterns: { id, name, path }[]` (SVG path d on a 24x24 grid)
  - `customShapes: { id, name, sides, star, rotation }[]` (star 1 = polygon)
  - `image: { src, fit: cover|contain|tile, opacity, blur, brightness, hue }`
  - `cell, inset, corner, lineWidth, radius, attack, release, follow, jitter,
    strokeAlpha, washAlpha, trail: fade|comet|pulse, fillCells`
  `}`
- `stage {`
  - `elements: StageElement[]` where StageElement = { id, kind, title, src,
    x, y, w, h, z, wave?, text?, rows? }; kind = specimen|custom|image|video|
    audio|iframe|note; rows (custom panels) = { icon, label,
    control: none|button|toggle|slider|chips|text }[]
  - `view: { x, y, zoom, snap, snapStep }` (pan/zoom/snap; NOT in undo history)
  `}`

Constants: `ELEMENT_SIZES` per-kind spawn sizes (specimen 380x430,
custom 340x300, image 440x320, video 480x330, audio 360x168,
iframe 520x380, note 320x190). Helpers: `defaultSpec()`, `defaultView()`,
`defaultBgImage()`, `nextId()`, `hexToRgb()`, and **`migrateSpec(parsed)`**:
deep-merges defaults under stored/imported specs (objects merge, arrays and
scalars replace) so older specs gain new fields silently. Every load/import
path goes through migrateSpec.

## 5. Engine semantics (`engine/index.ts`)

- `get(path)` / `set(path, value, coalesceKey?)` dot-path access;
  set records history (coalesced 700ms per key) then emits
  `change { path }`.
- `transaction(fn)` one history step for multi-field edits, emits `replace`.
- `undo()/redo()` swap the whole spec, emit `replace`.
- `reset()` -> defaults, `replace`.
- `exportJson()` / `importSpec(json)` (import migrates + `replace`).
- Elements: `addElement(kind, opts)` spawns centered in the CURRENT usable
  viewport (engine tracks it via `setViewportSize(w, h)` reported by the
  stage) with cascade offset `(count % 8) * 28` and z = max+1; custom kind
  gets 3 starter rows. `removeElement(id)`, `bringToFront(id)`,
  `element(id)`, `updateElement(id, patch, coalesce?)`.
- **Event routing contract (load-bearing):** `updateElement` inspects the
  patch. Keys outside `x,y,w,h,z,text` are STRUCTURAL -> emits
  `elements { id, op: "update" }`. Geometry/text -> `change { path:
  "stage.el.<id>" }` (nodes patch in place). add -> `elements { id,
  op: "add" }`, remove -> `elements { id, op: "remove" }`. A bare
  `elements` (no payload) means full re-render; only use deliberately.
- View: `engine.view` getter, `setView(patch)` persists + emits `view`,
  bypasses history on purpose (undo must never rewind panning).
- **Persistence**: IndexedDB is the source of truth (`lib/store.ts`,
  db "themeanizor", store "kv", key `themeanizor-spec-v1`). Writes are
  debounced 250ms (`persist()` -> `persistNow()`), flushed on `pagehide`.
  A localStorage mirror is written only when the serialized spec is
  <= 3,500,000 chars (LS_MIRROR_MAX); larger specs remove the LS copy.
  Boot: `await Engine.create()` prefers IDB, falls back to the LS mirror
  (this is also the migration path for pre-1.1.3 saves), then defaults.
- **History** (`history.ts`): stacks of structuredClone'd ThemeSpec objects
  (NOT JSON strings); immutable base64 media strings are shared across the
  up-to-120 steps, keeping memory flat and edits fast.

## 6. Rendering contracts (do not regress)

- **Stage** (`ui/components/stage.ts`): elements live in world coordinates
  inside `.stage-world`, transformed by `translate(view.x, view.y)
  scale(view.zoom)`. Wheel pans; ctrl/cmd+wheel zooms toward the cursor
  (0.2..4); dragging empty canvas pans; drag header moves, corner grip
  resizes (both snap to `view.snapStep` when `view.snap`).
  `patchElements(id, op)` performs INCREMENTAL updates: add appends one
  node, remove disposes+removes one node, update rebuilds only that node
  (per-element disposer map for waveforms). Playing video/audio and loaded
  iframes elsewhere must never reset when another element changes. Full
  render only on `replace`.
- **Inspector** (`ui/components/inspector.ts`): rebuilds fully on `replace`
  only. On `elements` it rebuilds ONLY sections with
  `rebuildOnElements: true` (currently just stage-elements). This is what
  prevents the column-wide flash and focus loss.
- **usableRect(stageEl)** (exported from stage.ts): the stage rect minus the
  right strip covered by the floating inspector; the allowance is the CSS
  var `--inspector-w` on `.content` (354px desktop, 0px in the <=900px
  stacked layout). ALL centering math (spawn viewport reporting, fitView,
  canvasbar zoomStep, navigator frame/moveTo) keys off usableRect.
- **Canvas overlay**: `.canvas-overlay` (z 30) hosts the canvasbar +
  navigator, inset `0 var(--inspector-w) 0 0`.
- **Media**: uploads go through `lib/media.ts` `importMedia(file, kind)`,
  which embeds base64 data URIs within caps (image 8MB, audio 12MB, video
  20MB) and falls back to session blob URLs (with alert) above them.
  Background image upload uses `fileToDataUrl` with its own 2.5MB cap
  (kept small because bg settings can be saved into localStorage presets).
  Stage src text inputs must never display data:/blob: values, only
  placeholders.

## 7. The background twin (critical invariant)

There are TWO implementations of the interactive background:

1. LIVE: `src/ui/components/background.ts` (reads engine, live updates)
2. EXPORTED: `src/engine/export/backgroundjs.ts` (emits a standalone JS
   module string with the config inlined as DEFAULT_CONFIG)

They implement identical drawing logic: `drawCell` (12 builtin patterns +
`custom:` Path2D patterns cached by id, scaled from the 24-grid, lineWidth
compensated by 1/scale), `shapedDist`/`polyDist` (builtin distances +
polygon/star customs), trail modes (fade/comet/pulse), cursor wash, the
`enabled` gate (frame loop idles, canvas hidden live), and the image layer
(cover/contain/tile + opacity/blur/brightness/hue). Blob: srcs are stripped
from the exported config. ANY change to one file must be mirrored in the
other in the same turn; note it in BUILD_NOTES.

## 8. CSS stacking model (why the glass works)

- `.content` is `position: relative` and defines `--inspector-w`.
- `.stage` spans the FULL content width, `z-index: 0` (its own stacking
  context caps element z below the column), `overflow: hidden`.
- `.inspector` is `position: absolute; top/right/bottom: 0; z-index: 40`,
  floating OVER the stage; its `.glass` panels backdrop-filter whatever is
  dragged beneath them (true liquid glass; verified by pixel-diff).
- At `max-width: 900px` the layout stacks: `.content` goes column,
  `--inspector-w: 0px`, inspector becomes static full-width.
- Gotcha that bit us twice: the injected glass stylesheet (from
  `glassCss()`) loads AFTER main.css, and `.glass { position: relative }`
  wins ties. Floating glass chrome therefore uses higher-specificity
  selectors (`.canvas-overlay > .canvasbar`, `.canvas-overlay > .navigator`).
  Similarly `.ins-text { width: 100% }` once beat `.theme-name`; topbar
  rules are scoped as `.topbar .theme-name`.

## 9. Icon system, kit library, MCP

**Icon dataset** (`frontend/public/icons/`): manifest.json lists 12 sets
(40,302 icons, 23MB). Each `set-<prefix>.json` has
`{ prefix, name, license, family, accent, width, height, styles,
categories, icons: [name, innerSvg, w, h, style, category, keywords[]] }`.
`lib/iconlib.ts` lazy-loads sets (`ensureSet`), searches loaded sets by
name+keywords (`search(query, setFilter, limit)`), `normalizeBody(body,
adaptStroke)` strips hard-coded stroke-widths so `--icon-stroke` applies,
`parseSvgUpload(text)` extracts { body, w, h } and forces currentColor.
The icon-library extension preloads "customized" and "lucide". Custom
glyphs are stored in spec (`icons.customGlyphs`), synced into the UI icon
registry by app.ts (`setCustomGlyphs`) on change/replace, and OVERRIDE
builtins by name (naming one `download` reskins the app + exports).
Per-set licenses live in the manifest; the dataset came from the user's
icolab build.

**Kit library**: `<repo>/kits/`, one folder per kit. Served by
`kitsLibraryPlugin()` inside `frontend/vite.config.ts` (dev + preview
middleware): `GET /api/kits` (list; only folders containing theme.json),
`GET /api/kits/:id/:file` (whitelisted 7 filenames), `POST /api/kits/:id`
body `{ files: [{ name, text }] }`, `DELETE /api/kits/:id`. Kit ids must
match `[a-z0-9][a-z0-9-_]{0,63}` (case-insensitive). The kit-library
extension lists/opens (importSpec of theme.json)/deletes/saves
(buildKitFiles + POST, id = slugify(meta.name)); it degrades with a
friendly message when the endpoints are absent (static builds).

**MCP server** (`mcp/server.mjs`, name `themeanizor-mcp-server`, stdio,
`@modelcontextprotocol/sdk` + zod, own package.json, 0 vulnerabilities):
tools `themeanizor_list_kits`, `themeanizor_get_kit`,
`themeanizor_get_kit_file` (all readOnlyHint) and `themeanizor_save_kit`
(destructiveHint, filename whitelist). KITS_DIR env, default `../kits`
relative to server.mjs (same folder as the app library). Errors are
returned in-result with recovery text; logging is stderr-only. `.mcp.json`
at repo root shows the wiring. Smoke-tested over raw JSON-RPC
(initialize -> tools/list -> calls, traversal id rejected).

## 10. Verification workflow (how this project is tested)

Environment notes for the sandbox: playwright + chromium are installed via
pip/playwright. The vite dev server MUST be started in the SAME bash session
as the test (background it, run tests, kill it):

```
cd frontend
(npm run dev > /tmp/vite.log 2>&1 & echo $! > /tmp/vite.pid; sleep 4; \
 python3 /tmp/<suite>.py; kill $(cat /tmp/vite.pid) 2>/dev/null)
```

The app exposes `window.__themeanizor = { engine }` for tests (added in
main.ts, intentional). Suites written so far (they lived in /tmp during the
session and are NOT in the repo; rewrite as needed):

- **v110 suite, 28 checks**: boot chrome present; spawn-in-view +
  standardized sizes; media appears immediately on src set; zoom bar
  (%, reset, fit); snap toggle; wheel pan; custom star shape + tuning
  sliders; custom pattern via paste; bg image layer; full-palette derive;
  section preset save/apply; icon sets load + search + add glyph; custom
  panel rows on stage + row designer; kit save/list/on-disk (7 files);
  undo leaves view alone.
- **v111 suite, 11 checks**: node-identity no-flash proofs (marked video +
  inspector panel survive another element's structural edits; incremental
  add), bg enabled toggle hides canvas, 7 new patterns animate errorless,
  dropdown contents, media-immediate regression.
- **glass suite, 6 checks**: stage spans under inspector, z layer, red
  panel behind an inspector panel shifts 98% of sampled glass pixels
  (red avg 17 -> 117) while inspector stays clickable, spawn + canvasbar
  center in the uncovered area.
- **b64 suite, 11 checks**: real filechooser uploads (png + wav fixtures)
  embed as data URIs and render; IDB reload persistence; kit save -> reset
  -> open round-trip restores media; demo.html embeds it; undo/redo with
  media; src inputs stay clean.
- **big-file test**: 6MB upload embeds (7.8MB base64), 30 recorded edits
  ~1.1s, LS mirror skipped, IDB reload intact.

Testing gotchas learned the hard way: reset state with BOTH
`localStorage.clear()` AND `indexedDB.deleteDatabase('themeanizor')` then
reload; override `window.prompt/confirm/alert` before UI flows; inspector
sections are `.ins-panel` (open with a helper that checks `.collapsed`);
preset bars add a first `<select>` to sections (index shift); `<canvas>`
computed display defaults to `inline`; screenshots: sample pixels with PIL
(unique-color counts / channel averages) rather than trusting eyeballs.
Exported kit files can be validated in node:
`node --input-type=module -e "import ... from './background.js'"`.

MCP smoke test: spawn `node server.mjs`, speak JSON-RPC over stdin
(initialize, notifications/initialized, tools/list, tools/call).

## 11. Version history (full details in BUILD_NOTES.md)

- **1.0.0** initial extraction: engine, spec v1, exporters, kit zip,
  8 inspector sections, stage elements, waveform, presets (accent chips),
  self-theming chrome.
- **1.0.1** vite 5 -> 8.1.5 + ts 5.9.3 (0 vulnerabilities); topbar
  specificity fix; `.tz-btn` nowrap in exported glass.css.
- **1.1.0** the big one: infinite canvas + canvasbar + navigator; spawn/
  size/z fixes; media-immediate event routing; custom patterns + polygon/
  star shapes + bg image layer (live + twin); derive-from-accent; generic
  per-section presets; icon library (dataset bundled) + custom glyphs +
  SVG upload; custom panels with row designer; kit library folder + vite
  middleware + panel; MCP server; window.__themeanizor test handle.
- **1.1.1** incremental element rendering (id+op events, per-element
  disposers, selective inspector rebuilds): no flash, no media resets;
  background enabled switch (mount-applied); 7 new builtin patterns.
- **1.1.2** true liquid-glass inspector: full-width stage under a floating
  z-40 inspector; usableRect viewport math; <=900px fallback.
- **1.1.3** uploads embed as base64 (caps 8/12/20MB); IndexedDB
  persistence (debounced, LS mirror <= 3.5MB, pagehide flush,
  Engine.create async factory, build target es2022); structuredClone
  history; clean src placeholders.

## 12. Known constraints, deliberate decisions, sharp edges

- Over-cap media and >2.5MB bg images fall back to `blob:` URLs: live-only,
  stripped from exports, session-scoped. The UI says so.
- Background presets can include an embedded bg image; section presets live
  in localStorage, hence the conservative 2.5MB bg cap.
- Custom pattern import assumes the SVG path uses a 24-unit coordinate
  space (true for icon-set paths); other spaces render scaled oddly. The
  paste-path route documents the 24x24 expectation.
- Imported icons keep their own fill conventions; `normalizeBody` only
  strips stroke-width (checkbox "Adapt stroke to theme", default on).
- Kit ids are sanitized everywhere (`[a-z0-9-_]`, 64 max) in both the vite
  middleware and the MCP server; only the 7 kit filenames are writable.
- The kit HTTP API exists only under the dev/preview server; the panel and
  MCP degrade gracefully without it.
- `main.ts` uses top-level await (Engine.create); vite build target is
  es2022. Do not lower it.
- Icon dataset adds ~23MB to the repo (zips to ~4.6MB); set licenses are
  recorded per set in the manifest.
- The 12 builtin patterns: hexagons/triangles/rings respect fillCells;
  crosses/lines/chevrons/slashes/asterisks/waves are stroke-only.
- History LIMIT 120 steps, COALESCE_MS 700; view changes never recorded.
- localStorage keys: spec mirror `themeanizor-spec-v1`, presets
  `themeanizor-presets-v1`. IDB: db `themeanizor`, store `kv`.
- npm installs in the sandbox need `--no-audit --no-fund` for speed; pip
  needs `--break-system-packages`.

## 13. How to run

```
./themeanizor_oc_install     (or .bat)   installs frontend + mcp deps
./themeanizor                (or .bat)   starts the dev server, port 5180
```
Manual: `cd frontend && npm install && npm run dev`. Type checks:
`npx tsc --noEmit`. Production build: `npm run build` (kit API absent in
static hosting). MCP: `cd mcp && npm install`, then wire `.mcp.json` or
`claude mcp add themeanizor -- node /abs/path/mcp/server.mjs`.

## 14. Where we left off / suggested next steps

v1.1.3 shipped with everything green: tsc, build, audits (0 + 0), suites
28 + 11 + 6 + 11 + big-file all passing, MCP smoke-tested. No known open
bugs. The user said earlier there are more improvements planned but has not
listed them yet; ask for the list.

Candidate polish items noticed while building (NOT requested, do not do
without asking): lazy record() to skip snapshot cloning on coalesced ticks;
waveform-from-real-audio decoding; icon-library virtualized grid for huge
result sets; kit thumbnails in the library panel; MCP tools for icon search
or spec mutation; multi-select/marquee on the canvas; keyboard shortcuts.

Packaging checklist for every future turn: bump version, BUILD_NOTES entry,
tsc + build + audits green, run/extend suites, `rm -rf frontend/dist`,
clean test kits out of `kits/`, zip excluding both node_modules dirs,
present the zip with a summary. Keep this file updated when architecture
or contracts change.

# IcoLab - Handoff Context

**Purpose of this doc:** hand the IcoLab build to a fresh chat with zero context
loss. The current repo is attached to that chat as a `.zip` alongside this file.
Read this top-to-bottom and you can pick up exactly where we left off.

**Current version:** `0.2.0` · **Status:** fully working, 0 npm vulnerabilities,
typechecks clean, builds clean, runtime-verified in headless Chromium.

---

## 1. What IcoLab is (one paragraph)

A standalone **TypeScript + Vite** frontend that browses, searches, themes, and
organizes **36,769 open-source SVG icons across 11 sets**, plus a companion
**Python MCP server** so an agent (Claude) can query the same library and pull
exact SVGs for builds. It's modeled on the lucide.dev gallery crossed with a
dense, categorized icon viewer. All icon bodies use `currentColor` so they
inherit theme/color. Dark-mode-first with a light theme, live accent, custom
groups, multi-select, category + style faceting, and lazy per-set loading (34–40
KB initial JS; the ~22 MB icon corpus is fetched one set at a time).

---

## 2. How to resume in the new chat

The new chat will have the repo `.zip`. To get running in the container:

```bash
# unzip wherever the uploads land, then:
cd icolab
npm install            # vite@^6.4.3 + typescript (only 2 dev deps; 0 runtime deps)
npm run build          # tsc && vite build  → dist/
npm run preview        # or serve dist/ statically
# dev server:
npm run dev            # (scripts ./icolab and ./icolab_oc_install wrap these)
```

**MCP server** (separate, optional):
```bash
cd icolab/mcp
./icolab_mcp_install   # makes a .venv and installs mcp[cli]>=1.27,<2
.venv/bin/python test_client.py   # smoke test (lists tools, runs search+get)
```

### Testing pattern that WORKS in this container (important gotcha)
Background processes die between separate bash tool calls, and naive `&`
backgrounding makes the tool hang. The reliable pattern is: **start the static
server and run the browser test in the SAME bash call, closing stdin**:

```bash
cd icolab/dist && nohup python3 -m http.server 4890 >/tmp/py.log 2>&1 </dev/null & disown -a 2>/dev/null
sleep 3
cd /home/claude && timeout 60 node smoke.mjs </dev/null 2>&1
```

Puppeteer/Chromium for smoke tests lives at (bundled with mermaid-cli):
- puppeteer module: `/home/claude/.npm-global/lib/node_modules/@mermaid-js/mermaid-cli/node_modules/puppeteer/lib/esm/puppeteer/puppeteer.js`
- chrome binary: `/home/claude/.cache/puppeteer/chrome-headless-shell/linux-131.0.6778.204/chrome-headless-shell-linux64/chrome-headless-shell`
- launch with `headless: 'shell'`, args `--no-sandbox --disable-setuid-sandbox`.
- **Screenshots sometimes render blank** with headless-shell - trust DOM
  assertions (`$eval`/`$$eval`) over screenshots. Verifying computed styles via
  `getComputedStyle` is the reliable way to confirm CSS.

---

## 3. Governing skills / conventions (we followed these; keep following them)

Two user skills were active from the original session and shaped everything:

- **`verified`** (`/mnt/skills/user/verified/SKILL.md`): strict citation /
  cross-validation for factual claims. Used for the icon-library license/count
  research (Part 1). Every license + count was cross-checked against the
  project's own LICENSE files, the npm registry, and Iconify's `icon-sets`
  registry.
- **`dev-rules`** (`/mnt/skills/user/dev-rules/SKILL.md`): the build doctrine.
  Key rules we adhered to and MUST keep:
  - **SEDO surgical edits** - precise `str_replace`, no wholesale rewrites unless
    necessary.
  - **Modular architecture with a decoupled core engine** - strict dependency
    direction `extensions → engine ← ui`. The engine is headless/DOM-free.
  - **Dark-mode-default, themeable via CSS tokens.**
  - **Inline `currentColor` SVG for UI chrome icons** (toolbar/buttons)  - 
    hand-authored, NOT an icon-library dependency.
  - **Hard bans:** no emojis anywhere (including markdown); no em dashes in
    markdown (use interpunct · instead); no icon-library dependencies for chrome;
    do NOT use the `ask_user_input_v0` question-card tool.
  - **Versioned deliverables** each turn: zip named `icolab_v*.*.*` to
    `/mnt/user-data/outputs/`, then present it.
  - **License-vet every dependency.**
  - Pixel-alignment discipline, zero DOM flash/flicker, near-zero in-code
    comments routed to context logs.

Also relevant: **`mcp-dev-oracle`** (`/mnt/skills/user/mcp-dev-oracle/SKILL.md`)
was used to build the MCP server (API-wrapper archetype, stdio, stateless).

---

## 4. The 10 verified icon libraries (Part 1 research result)

All cross-validated. These are the sets that shipped, plus 2 extras:

| # | Set | prefix | License | ~Count | Notes |
|---|-----|--------|---------|--------|-------|
| 1 | Lucide | `lucide` | ISC | 2,023 | reference set; has REAL upstream tags |
| 2 | Tabler | `tabler` | MIT | 6,378 | largest line set |
| 3 | Phosphor | `ph` | MIT | 9,198 | 6 weights |
| 4 | Bootstrap Icons | `bi` | MIT | 2,090 | ubiquitous |
| 5 | Heroicons | `heroicons` | MIT | 1,297 | Tailwind team |
| 6 | Iconoir | `iconoir` | MIT | 2,020 | premium line |
| 8 | Solar | `solar` | **CC BY 4.0** | 7,410 | **ATTRIBUTION REQUIRED** - credit "Solar Icons by 480 Design" |
| 9 | Boxicons | `bx` | MIT | 2,423 | general-purpose |
| 10 | Myna UI | `mynaui` | MIT | 2,888 | modern line |
| + | LobeHub AI | `lobehub` | MIT collection | 903 | AI/LLM brand logos - **marks are TRADEMARKS**, nominative use only |
| + | Brand marks (from LobeHub and Lucide) | `customized` | MIT (LobeHub) / ISC (`link`) | 139 | brand marks from the user's uploaded icons, kept where the path data matches LobeHub (138) or Lucide (1) |

Remix Icon (`ri`, 3,244) was removed: the bundled copy carried icons
released under the Remix Icon License v1.0, not Apache-2.0 (see the skill
pack's `CREDITS.md`).

**Two licensing obligations that carry through the whole product (incl. MCP):**
- **Solar = CC BY 4.0** → must visibly credit "Solar Icons by 480 Design" if
  shipped. Remove `set-solar.json` + its manifest entry if you can't credit.
- **LobeHub logos = trademarks** → MIT covers the SVG files, NOT the brand marks.
  Use only to identify the provider depicted. `get_icon_svg` returns each icon's
  license so this surfaces to agents.

**Total: 36,769 icons across 11 sets.**

---

## 5. Repository map (every file, what it does)

```
icolab/
├── index.html                  # entry HTML. Inline <head> script applies persisted
│                               #   theme + accent BEFORE first paint (no flash).
│                               #   Reads localStorage keys icolab.theme / icolab.accent.
├── package.json                # name "icolab", v0.2.0. Deps: vite ^6.4.3, typescript
│                               #   ^5.5.4 (both MIT). 0 runtime deps.
├── tsconfig.json               # strict TS.
├── vite.config.ts              # static build, base './', data lazy-loaded from public/.
├── .env.example                # placeholders for future hosting/auth (unused now).
├── .gitignore
├── README.md                   # user-facing overview + quickstart + MCP setup.
├── BUILD_NOTES.md              # engineering log + full changelog + licensing determination.
├── LICENSES.md                 # per-set license table + the Solar/LobeHub obligations.
├── HANDOFF_CONTEXT.md          # THIS FILE.
├── icolab / icolab.bat                     # boot scripts → npm run dev
├── icolab_oc_install / .bat                # install scripts → npm install
│
├── public/data/                # THE ICON CORPUS (generated; ~22 MB uncompressed)
│   ├── manifest.json           #   { generated, total, categoryOrder[], sets[] }
│   └── set-<prefix>.json        #   one per set (11 files). See tuple format below.
│
├── src/
│   ├── main.ts                 # entry: create Engine → init() → activate extensions → mount App.
│   ├── engine/                 # HEADLESS core. No DOM. No framework.
│   │   ├── index.ts            #   Engine class (335 lines). Manifest, lazy per-set load,
│   │   │                       #   search/filter pipeline, category+style faceting, group
│   │   │                       #   CRUD, MULTI-SELECT state, view state, persistence.
│   │   │                       #   Also exports theme helpers setTheme/getTheme/setAccent.
│   │   │                       #   DEFAULT_VIEW.color = '#F3710D'.
│   │   ├── types.ts            #   RawIcon tuple, Icon, SetMeta, Manifest, Group, ViewState,
│   │   │                       #   CategoryCount, SizePreset.
│   │   ├── events.ts           #   tiny typed Emitter<Events>.
│   │   └── storage.ts          #   localStorage wrappers w/ in-memory fallback. Keys are
│   │                           #   namespaced "icolab.*". Probe key __icolab_probe__.
│   ├── extensions/             # feature modules that self-register (dev-rules pattern).
│   │   ├── registry.ts         #   register/activateAll/disposeAll.
│   │   └── starter-groups.ts   #   seeds "Toolbar" + "Navigation" groups on first run using
│   │                           #   customized:<name> ids. Flag key icolab.seeded.
│   ├── lib/
│   │   ├── dom.ts              #   el()/clear()/frag()/debounce()/raf2()/copyText()/downloadText().
│   │   │                       #   el() uses Object.assign so DOM PROPERTY names must be exact
│   │   │                       #   (tabIndex not tabindex).
│   │   └── render.ts           #   svgMarkup()/svgFile()/jsxSnippet()/dataUri() (+ stroke coercion).
│   ├── ui/
│   │   ├── app.ts              #   App orchestrator (228 lines). Owns layout, wires components
│   │   │                       #   to engine, runs debounced compute→render pipeline.
│   │   ├── theme/tokens.css    #   ALL CSS variables. Dark default + light variant + checkerboard.
│   │   │                       #   Defines --accent (#f97316) and --gradient-accent (defaults to
│   │   │                       #   var(--accent); JS syncs it to picked icon color).
│   │   ├── icons/index.ts      #   hand-authored currentColor chrome icons + uiIcon(). The
│   │   │                       #   "logo" chrome icon is the rotated N-mark.
│   │   ├── components/
│   │   │   ├── header.ts       #   Single condensed toolbar row: brand+stats LEFT, controls
│   │   │   │                   #   RIGHT (size / BG / color / stroke / theme). NO search here.
│   │   │   │                   #   DEFAULT_ICON_COLOR='#F3710D'. syncGradientAccent() drives the
│   │   │   │                   #   toolbar gradient tint from the picked color. Theme toggle also
│   │   │   │                   #   resets BG to 'app'. Right-click theme btn = set accent.
│   │   │   ├── sidebar.ts      #   Sets nav (All + 11 sets) + Groups CRUD + export/import.
│   │   │   │                   #   Category drill-down was REMOVED (per user). groups export as
│   │   │   │                   #   icolab-groups.json.
│   │   │   ├── search.ts       #   Gallery search bar (top-right of gallery). Icon padding + X
│   │   │   │                   #   alignment fixed. Placeholder "Search 36,000+ icons by name,
│   │   │   │                   #   tag, or category…".
│   │   │   ├── grid.ts         #   Incremental grid (BATCH=240) via IntersectionObserver. Cells
│   │   │   │                   #   have MULTI-SELECT checkbox; ctrl/cmd/shift-click also selects;
│   │   │   │                   #   plain click opens drawer. loadingState()/emptyState() exports.
│   │   │   ├── drawer.ts       #   Detail drawer: big preview + copy name/SVG/JSX/data-URI/id +
│   │   │   │                   #   download + group toggles + pickColor(). Exports pickColor().
│   │   │   ├── selection-bar.ts#   Docked multi-select bar. "Add to group" (existing or new) for
│   │   │   │                   #   all selected at once. Listens to engine 'selection-change'.
│   │   │   ├── modal.ts        #   promptText()/confirmDialog()/textareaDialog().
│   │   │   └── toast.ts        #   toast().
│   │   └── (facet bars + gallery-top are built inline in app.ts, styled in main.css)
│   └── styles/main.css         #   All layout + component CSS (490 lines). Header, gallery-top,
│                               #   search, facet bars, cells+checkbox, sidebar, drawer,
│                               #   selection-bar, toast, responsive, reduced-motion.
│
├── tools/                      # DATA PIPELINE (run to regenerate public/data/)
│   ├── build-data.mjs          #   reads @iconify-json/* + @lobehub/icons-static-svg +
│   │                           #   lucide-static (tags) + custom-index.ts → normalizes → writes
│   │                           #   per-set JSON + manifest.json. TUPLE v2 (see below).
│   ├── classify.mjs            #   keyword category classifier (~28 categories, CATEGORY_ORDER).
│   ├── custom-categories.json  #   original category labels for the Customized set (key→label),
│   │                           #   extracted from the user's source viewer.
│   └── README.md               #   how to regenerate.
│
└── mcp/                        # MCP SERVER (lets Claude/agents query the library)
    ├── server.py               #   FastMCP stdio server (345 lines). Reads ../public/data by
    │                           #   default; ICOLAB_DATA env overrides. NEVER logs to stdout.
    ├── test_client.py          #   stdio client smoke test.
    ├── requirements.txt        #   mcp[cli]>=1.27,<2
    ├── icolab_mcp / icolab_mcp_install   # run / setup scripts (make .venv).
    ├── README.md               #   full setup: Claude Code, Claude Desktop, uvx, Inspector.
    └── .gitignore
```

---

## 6. Data format (critical for any pipeline/engine/MCP work)

**Per-icon tuple in `set-*.json` (v2, 7 elements):**
```
[name, body, width, height, style, category, tags]
```
- `name` (string) - icon name within the set.
- `body` (string) - inner SVG markup, uses `currentColor`.
- `width`, `height` (numbers) - viewBox dims.
- `style` (string) - 'default' | 'line' | 'fill' | 'bold' | 'duotone' | 'broken' | etc.
- `category` (string) - one browsable category (from classify.mjs, or original
  labels for Customized).
- `tags` (string[]) - extra search terms. Only Lucide has real ones (from
  `lucide-static/tags.json`); other sets have `[]`.

**`set-*.json` top-level:** `{ prefix, name, license, family, accent, width,
height, styles[], categories[[name,count]...], icons[[...]...], note? }`

**`manifest.json`:** `{ generated, total, categoryOrder[], sets[{prefix, name,
license, family, accent, count, styles[], categories(number), bytes, file,
note?}] }`

**Icon id convention everywhere:** `` `${prefix}:${name}` `` (e.g.
`lucide:arrow-up`, `customized:anthropic`). Globally unique; used by groups,
multi-select, and the MCP `get_icon_svg`.

---

## 7. Engine API surface (src/engine/index.ts)

Key methods a continuation is likely to touch:
- `init()` - loads manifest, emits ready.
- `loadSet(prefix)` / `loadAll()` - lazy, cached, deduped via in-flight map.
- `computeResults()` → `{icons, total}` - the search/filter pipeline. Filters by
  activeSet/activeGroup, then catFilter, then query tokens (matched across
  name+prefix+style+category+tags, every token must match), then styleFilter.
- `availableCategories()` / `availableStyles()` - for the facet bars.
- View: `patchView(partial)`, `setColor(hex)`, `setSize(preset)`. Persisted to
  `icolab.view`.
- Groups: `createGroup`, `renameGroup`, `recolorGroup`, `deleteGroup`,
  `toggleInGroup`, `isInGroup`, `groupsContaining`, `exportGroups`,
  `importGroups`. Persisted to `icolab.groups`.
- Multi-select: `toggleSelect`, `isSelected`, `selectMany`, `clearSelection`,
  `selectionCount`, `addSelectionToGroup(groupId)`.
- Events emitted: `ready`, `set-loading`, `set-loaded`, `view-change`,
  `groups-change`, `selection-change`, `results`, `error`.
- Module-level theme helpers: `setTheme('dark'|'light')`, `getTheme()`,
  `setAccent(hex)`.

`ViewState` = `{ query, activeSet, activeGroup, styleFilter, catFilter, size,
color, bg, strokeOnly }`. Default color is `#F3710D`, default bg `'app'`.

---

## 8. MCP server tools (mcp/server.py)

Archetype: data/API wrapper. stdio transport, loopback, read-only. Reads the
SAME `public/data/*.json` the app serves (one source of truth). Never writes to
stdout (that's the protocol channel); diagnostics go to stderr.

Tools:
- `list_icon_sets()` → all sets w/ counts, styles, license, category count, grand total.
- `list_categories(set?)` → categories (w/ counts) for a set, or global vocabulary.
- `search_icons(query, set?, style?, category?, limit=30)` → ranked matches with
  ids + 24px SVG previews. Every query token must match name/tag/category. Ranks
  exact-name > prefix > contains > tag/category.
- `get_icon_svg(id, size?, stroke_color?)` → full SVG markup (the paste artifact),
  plus license/metadata. Bodies use currentColor; `stroke_color` bakes a fixed
  color. Bad id returns "did_you_mean" suggestions.

Plus prompt `find_icons_for_build` (strategy: search → keep one set consistent →
get_icon_svg → theme via currentColor; respects Solar/LobeHub obligations).

Register with Claude Code:
`claude mcp add icolab -- /abs/path/icolab/mcp/.venv/bin/python /abs/path/icolab/mcp/server.py`

Verified end-to-end: all tools work, tag search resolves (e.g. Lucide tag
"bidirectional" returns the right icons), licenses carry through per icon.

---

## 9. Complete change history (what happened, in order)

**Original session (pre-compaction, summarized):**
- Part 1: researched + verified the top 10 open-source icon libraries (licenses,
  counts) with citations.
- Part 2: built IcoLab v0.1.0 - the engine/UI/extensions architecture, the data
  pipeline, and a working zip. (At that time it was branded "IconLab" with a
  "NodeMode" custom set.)

**Turn: big edit round (→ v0.2.0).** User requested and we delivered:
1. Rebrand IconLab → **IcoLab** everywhere (code, docs, scripts, package name).
2. The custom set renamed "NodeMode" → **"Customized"** (`set-customized.json`,
   prefix `customized`).
3. Title-bar N-mark **rotated 45°**.
4. **Every "nodemode" string removed** from the entire build (verified: none in
   code/data/DOM; only a history note remains in BUILD_NOTES). The N-mark icon
   `logo` renamed `custom-n-mark`. (Functional node-graph icon names like
   `nodeHub` kept - they're descriptive, not branding.)
5. BG swatch bar: **drop-shadows** behind swatches + subtle **orange gradient**
   container.
6. **Search icon padding** + X (clear) button alignment fixed.
7. Header **condensed to a single row**; search **moved into gallery top-right**.
8. **Rich categories + tags** added for all sets (classify.mjs ~28 categories;
   Lucide real tags; Customized keeps its original labels, 3 of them after the licence pruning). Searchable by
   name/tag/category. Category drill-down in sidebar + facet bars over grid.
9. **Multi-select** icons → add many to a group at once (grid checkboxes +
   ctrl/shift-click + docked selection bar).
10. **MCP/agent integration** built (`mcp/`) so Claude can connect and find icons.

**Turn: security fix.** npm audit showed 2 vulns (moderate+high) from esbuild via
Vite 5. Fixed by upgrading to **Vite 6.4.3** (esbuild 0.25.12, patched) - chosen
over Vite 7/8 to keep broad Node support (18/20/22) and avoid the Node 20.19+
floor. Verified `npm audit` = **0 vulnerabilities** on a fresh install; pin is
`"vite": "^6.4.3"`.

**Turn: UI refinements (most recent, all shipped in current zip).** User asked:
1. **Search bar wider** - `.search-wrap` now 560px (was 360px).
2. **Categories removed from the side panel** - sidebar is sets + groups only.
   Category filtering still available via the facet bar above the grid.
3. **Gradient on ALL top controls, tied to currentColor** - the same gradient
   the user liked (unchanged look) now applies uniformly to size / BG / color /
   stroke / theme controls, driven by a live `--gradient-accent` CSS variable
   that JS (`syncGradientAccent`) keeps in sync with the picked icon color
   (falls back to `--accent`). Verified at render level across all control types.
4. **Default color `#F3710D`** - engine `DEFAULT_VIEW.color` + header
   `DEFAULT_ICON_COLOR`. The picker opens on it and the gradient starts tinted
   to it.
5. **Light-mode click → BG app** - the theme toggle also resets the preview
   background to 'app' and moves the active BG button there.

Note on the **"AUTO" button**: since the default is now a real color (not "follow
theme"), AUTO resets the picker to `#F3710D` and re-tints the gradient. An open
option: change AUTO to mean "follow theme text color" instead (one-line change)  - 
user was told about this; not yet decided.

---

## 10. Current verified state (as of this handoff)

- `npm audit` → **0 vulnerabilities** (Vite 6.4.3 / esbuild 0.25.12).
- `npx tsc --noEmit` → clean.
- `npm run build` → clean. Output ~40 KB JS (12 KB gzip), ~22 KB CSS, data lazy.
- Runtime smoke tests pass: 240-cell initial batch renders, search/set-switch/
  drawer/facets/multi-select/theme all work, **0 console errors**.
- No "iconlab" anywhere; no "nodemode" anywhere (except the intentional history
  line in BUILD_NOTES).
- Deliverable: `icolab_v0.2.0.zip` (~4.6 MB; node_modules, dist, and the MCP
  .venv are excluded; the full icon corpus IS included).

---

## 11. Known-good "next steps" backlog (not built yet)

From BUILD_NOTES + discussion, likely candidates for the next session:
- Drag-to-reorder icons within a group; drag between groups.
- Per-group export as an SVG sprite / icon-font / TS module.
- URL state (shareable deep links to set + query + category).
- MCP: a `get_many_svgs` batch tool; optional resource_links for large pulls.
- Decide the AUTO-button behavior (reset-to-default vs. follow-theme).
- Optional: fuzzy search (currently substring/token match).

---

## 12. Gotchas / lessons (save yourself time)

- **dev-rules bans:** no emojis (even in markdown), no em dashes in markdown (use
  · ), no icon-library deps for chrome icons, never use the ask_user_input_v0
  card. Versioned zip each turn to /mnt/user-data/outputs/ + present it.
- **el() helper needs exact DOM property names** (tabIndex, not tabindex) because
  it uses Object.assign.
- **Background server + browser test must share one bash call** with stdin closed
  (`</dev/null`, `nohup ... & disown`), or the tool hangs / server dies.
- **headless-shell screenshots can be blank** - verify via DOM/computed-style
  assertions, not screenshots.
- **No-flash contract:** theme+accent applied inline in index.html <head> before
  paint; `--gradient-accent` defaults to `--accent` in tokens.css so the gradient
  shows on first paint before JS runs; fixed CSS-grid shell; grid batches append
  (never shift painted rows); `content-visibility` on offscreen cells;
  prefers-reduced-motion respected. Preserve all of this.
- **Regenerating data:** `cd tools && node build-data.mjs && cp out/*.json
  ../public/data/`. To include the Customized set, drop the user's icons file as
  `tools/custom-index.ts` (it parses `export const ICONS = { name: \`<svg>…\` }`).
  Needs @iconify-json/* + @lobehub/icons-static-svg + lucide-static installed in
  tools/.
- **Licensing is load-bearing:** keep Solar's CC-BY attribution and LobeHub's
  trademark note in LICENSES.md and the MCP output whenever those sets ship.

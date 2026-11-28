# IcoLab

Browse, search, theme, and organize **36,769 open-source SVG icons** across 11
sets - a blend of the lucide.dev gallery and a dense, categorized viewer, built
as a real TypeScript + Vite app (not a single HTML file).

Icons are lazy-loaded per set, render with `currentColor` so they follow your
theme and color picks, and can be collected into custom groups that persist
locally. Ships dark-mode-first with a light theme and a live accent picker. A
companion **MCP server** lets Claude (or any agent) search the same library and
pull exact SVGs for your builds.

## Quick start

```bash
./icolab_oc_install      # npm install   (Windows: icolab_oc_install.bat)
./icolab                 # npm run dev    (Windows: icolab.bat)
```

Then open the printed local URL. Production build:

```bash
npm run build            # → dist/ (static; serve behind any web server)
npm run preview          # preview the built dist/
```

The built `dist/` is a fully static bundle (the icon data in `public/data/` is
copied in) - drop it behind nginx, an S3/static host, or your own backend.

## What's inside

**Icon sets (all open-source):** Lucide (ISC), Tabler, Phosphor, Bootstrap
Icons, Heroicons, Iconoir, Myna UI, Boxicons (MIT),
Solar (CC BY 4.0 - attribution required), LobeHub AI brand logos (MIT
collection), and the **Brand marks (from LobeHub and Lucide)** set (prefix `customized`, 139 icons, kept where they
match a LobeHub or Lucide drawing). See `LICENSES.md`
for per-set terms and the two attribution/trademark obligations.

**Features**
- Search across every icon by name, **tag**, or **category**; scope to one set,
  "All", or a group. Lucide carries its real upstream tags; every set is
  auto-classified into ~28 browsable categories.
- **Category drill-down** in the sidebar under the active set, plus category and
  style **facet bars** above the grid - filter by either with one click.
- Style facets per set (Solar: bold / duotone / broken / line; Phosphor's six
  weights; Boxicons fill/outline, etc.).
- Four preview sizes (S / M / L / XL), six preview backgrounds incl. a
  checkerboard, a live icon color picker, and an outline/filled toggle.
- **Multi-select**: check several icons (or Ctrl/Cmd/Shift-click) and add them
  all to a group at once - new or existing - from the selection bar.
- Custom groups: create, rename, recolor, delete; add any icon from any set;
  export/import as JSON. Two example groups are seeded on first run.
- Detail drawer per icon: large preview + copy as name / SVG / JSX / data-URI /
  id, and download the SVG.
- Dark/light theme (persisted) and a runtime accent color (right-click the theme
  button). No layout flash on load.

**Keyboard:** `/` focuses search · `Esc` closes the drawer/dialogs or clears a
multi-selection.

## Use it from Claude (MCP)

`mcp/` is a local MCP server that exposes this library to an agent. It reads the
same `public/data/` files, so what Claude finds matches the app exactly.

```bash
cd mcp
./icolab_mcp_install                 # sets up a venv + installs the MCP SDK
# register with Claude Code:
claude mcp add icolab -- "$(pwd)/.venv/bin/python" "$(pwd)/server.py"
```

Then ask Claude: *"search IcoLab for a settings icon in the lucide set and give
me the SVG."* Tools: `list_icon_sets`, `list_categories`, `search_icons`,
`get_icon_svg`. Full setup (Claude Desktop config, uvx, Inspector) in
`mcp/README.md`.

## Architecture

Modular, with a strict dependency direction `extensions → engine ← ui`:

```
src/
├── engine/        headless power engine - state, set loading, search/filter,
│                  categories, groups, multi-select, persistence, events.
├── extensions/    registry.ts + feature modules that self-register.
├── ui/            header, sidebar, gallery search, facet bars, grid, drawer,
│                  selection bar, theme tokens, chrome icons.
├── lib/           small DOM + render helpers.
└── main.ts        create engine → activate extensions → mount UI.

public/data/       one JSON per set + manifest.json (the icon corpus).
tools/             build-data.mjs - regenerates public/data from source packages.
mcp/               local MCP server exposing the library to agents.
```

The engine is usable without the UI, so the UI stays swappable and the engine
stays the stable center. Chrome icons (toolbar/buttons) are hand-authored inline
`currentColor` SVG; the 36k browsed icons are the data.

## Regenerating the icon data

The corpus in `public/data/` is generated from upstream packages. To change
which sets are included or refresh them:

```bash
cd tools
npm install @iconify-json/lucide @iconify-json/tabler ... lucide-static
# (drop your custom set's index.ts here as custom-index.ts to include it)
node build-data.mjs                   # writes tools/out/*.json
cp out/*.json ../public/data/
```

Each icon is normalized to a compact `[name, body, width, height, style,
category, tags]` tuple with a `currentColor` body. Lucide gets real tags from
`lucide-static`; every set is classified into categories by `classify.mjs`; the
Customized set keeps its original category labels.

## License

Application code: your project. Bundled icon assets: each under its own license  - 
see `LICENSES.md`. Note especially Solar (CC BY 4.0 attribution) and the LobeHub
brand-trademark caveat before shipping publicly.

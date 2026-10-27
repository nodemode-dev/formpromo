---
name: ui-ux-icons-skills
description: "Design, apply, and verify complete UI/UX theme systems: liquid-glass dark themes, design tokens, pointer-reactive interactive backgrounds, and inline currentColor SVG icons from a bundled 40,302-icon library. Built from two bundled working repos, themeanizor (theme-kit designer + exporter + MCP server) and IcoLab (12-set icon browser + MCP server), plus a real exported kit. Use whenever the user mentions theme kits, themeanizor, IcoLab, tokens.css, glass.css, background.js, icons.js, theme.json, liquid glass, glassmorphism, design tokens, dark-mode theming, interactive backgrounds, icon search or packs, currentColor SVG, custom glyphs, or wants to style or retheme an app, pick icons for a build, generate a kit from a spec, or wire a kit into a project. Also for 'make my UI look like the kit', 'find me a settings icon', 'export my theme', or running/registering either app or MCP server. Route through the uiux-director sub-skill by default."
---

# UI + UX + Icons Skills (Consolidated)

One pack for the full theme-system lifecycle: design a theme, export it as a
seven-file **theme kit**, wire that kit into any build as a hard visual spec,
source icons from a 40,302-icon open-source library, and verify the result.
It is built from two working repos the user develops (bundled here in full)
and the real kit format they export:

- **themeanizor v1.1.3** · a standalone frontend-only theme designer
  (vanilla TS + Vite, port 5180, zero runtime deps). Designs liquid-glass
  dark themes on an infinite canvas and exports theme kits. Includes a kit
  library folder served over HTTP in dev, and a Node MCP server.
- **IcoLab v0.2.0** · a browser for 40,302 inline currentColor SVG icons
  across 12 open-source sets, with search, categories, groups, and a Python
  MCP server exposing the same library to agents.
- **orange-hollow-interactive-theme** · a real exported kit, bundled as the
  worked example of the kit contract.

The pack also ships **standalone scripts compiled/derived from those repos**
so the core capabilities work in any sandbox without booting either app:
generate a full kit from a `theme.json`, search and extract icons straight
from the bundled dataset, and audit a project for tokens-only styling.

## How This Pack Is Laid Out

```
ui-ux-icons-skills/
├── SKILL.md                        <- you are here (master orchestrator)
├── assets/repos/                   <- the two source repos, bundled verbatim
│   ├── themeanizor/        # full repo, v1.1.3 (app, exporters, MCP, kits/)
│   └── icolab/             # full repo, v0.2.0; canonical icon dataset
│                           # (set files gzipped; restore_icon_data.py
│                           # rebuilds either app's data before booting)
└── sub-skills/                     <- specialists, each with its own SUB-SKILL.md
    ├── uiux-director/              (entrypoint, routing, phase flow, doctrine)
    ├── uiux-theme-kit-consumer/    (wire a kit into a build; bundles the example kit)
    ├── uiux-theme-kit-authoring/   (author/edit kits; build_kit.mjs generator)
    ├── uiux-icon-librarian/        (40k icon search/extract; icon_search.py)
    ├── uiux-interactive-background/(background.js physics and configuration)
    ├── uiux-app-runner-mcp/        (boot both apps, register both MCP servers)
    └── uiux-verification/          (checklists + audit_tokens.py gate)
```

Paths inside a sub-skill's `SUB-SKILL.md` (`references/...`, `scripts/...`,
`assets/...`) are relative to that sub-skill's folder. When a sub-skill names
a sibling, resolve it under `sub-skills/<sibling>/...`. The shared repos
live at `assets/repos/` relative to this file.

## Routing: Which Sub-Skill To Load

For broad or multi-part requests, **start with
`sub-skills/uiux-director/SUB-SKILL.md`**; it owns intake, ordering, and the
completion gates, and pulls in the specialists. Load a specialist directly
only for a narrow, self-contained ask.

| If the request is about… | Load this sub-skill |
| --- | --- |
| Anything broad: theme a whole app, "use my kit everywhere", design plus apply plus icons, unclear scope | `uiux-director` (then it loads the rest) |
| Applying an existing kit to a project: load order, panel anatomy, data attributes, retheming, demo.html as acceptance target | `uiux-theme-kit-consumer` |
| Creating or editing a theme: theme.json fields, generating tokens.css/glass.css/background.js/icons.js/demo.html from a spec, the glass CSS technique | `uiux-theme-kit-authoring` |
| Finding, extracting, packing, or licensing icons; custom glyphs; reskinning builtin glyphs | `uiux-icon-librarian` |
| The pointer-reactive background: mounting, patterns, shapes, trails, physics tuning, custom patterns, image layer | `uiux-interactive-background` |
| Running themeanizor or IcoLab, the kit library HTTP API, registering or using either MCP server | `uiux-app-runner-mcp` |
| Proving the work: integration checklist, tokens-only audit, licensing check | `uiux-verification` |

## Standalone Script Quickstart

These run without extracting the repos and were verified against them:

```bash
# Generate a complete 7-file theme kit from a theme.json (partial specs fine):
node sub-skills/uiux-theme-kit-authoring/scripts/build_kit.mjs spec.json outdir/

# Search 40,302 icons and pull SVGs (reads the bundled icolab dataset directly):
python3 sub-skills/uiux-icon-librarian/scripts/icon_search.py search "settings" --set lucide
python3 sub-skills/uiux-icon-librarian/scripts/icon_search.py get lucide:settings --out settings.svg

# Gate: prove a project styles only through tokens (exit 1 on violations):
python3 sub-skills/uiux-verification/scripts/audit_tokens.py path/to/project
```

## The Theme Kit Contract (know this shape everywhere)

A kit is seven files: `theme.json` (full machine-readable spec, source of
truth), `tokens.css` (every design token as CSS custom properties, load
first), `glass.css` (the `.glass` liquid-glass primitive plus `tz-*`
component classes, load second), `background.js` (standalone ES module of
the interactive background with the designed physics inlined), `icons.js`
(inline currentColor SVG icon pack), `demo.html` (one self-contained page
reproducing the designed UI, the visual acceptance target), and
`AGENT_README.md` (integration brief; read it first when a kit is handed
over). Treat a received kit as a hard design spec: wire functionality into
it, never restyle it.

## Design Doctrine (applies across every sub-skill)

- Every color, radius, blur, shadow, font size, and spacing comes from a
  variable in `tokens.css`. New components compose existing tokens; retheme
  by overriding variables, never by editing components.
- Icons are inline `currentColor` SVG on a 24-unit grid. Never add an
  icon-library dependency; never use emojis (in UI copy, code, or markdown).
- Dark-mode-first. The background canvas mounts once on `body` at z-index 0;
  all UI sits above it at z-index 1 or higher.
- Behavior toggles ride `data-*` attributes on `<html>`; `glass.css` keys
  off them (see the consumer sub-skill for the full table).
- Licensing travels with icons: Solar is CC BY 4.0 (credit "Solar Icons by
  480 Design" if shipped) and LobeHub AI marks are trademarks (nominative
  use only). `uiux-icon-librarian` has the full table.
- In the user's wider ecosystem (dev-rules), markdown avoids em dashes (use
  the interpunct ·) and every deliverable is versioned. Follow those
  conventions when producing files alongside this pack.

## Verification Bar

Do not claim theme work is complete on assertion alone. Minimum evidence:
the kit files load in the target (or `demo.html` opens and matches), the
background mounts and reacts, `audit_tokens.py` exits 0 on app code, icons
render from `icons.js` or packed glyphs, and any Solar/LobeHub obligations
are recorded. `uiux-verification` holds the checklists.

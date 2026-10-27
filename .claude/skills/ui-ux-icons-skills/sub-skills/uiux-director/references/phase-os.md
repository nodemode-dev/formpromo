# Phase OS · ordering, ledgers, and gates for theme-system jobs

This is the fallback operating system when running a broad job. Each phase
names its owner sub-skill, its inputs, and its exit gate. Skipping a gate is
allowed only if the user explicitly says so; record the skip in the ledger.

## Ledger format (include in the final report)

```
references loaded: <path> yes/no (reason if no)
scripts run:       <command> -> <one-line result>
gates:             <gate> pass/fail/skipped(reason)
licenses:          <set (license)> ... or "none beyond MIT/ISC/Apache"
```

## Phase 1 · Kit acquisition or authoring

Owner: `uiux-theme-kit-consumer` (kit exists) or `uiux-theme-kit-authoring`
(designing).

- Kit exists: read its `AGENT_README.md`, then `theme.json`. Confirm all
  seven files are present; if only `theme.json` exists, regenerate the rest
  with `build_kit.mjs` (that is a faithful v1.1.3 export).
- Designing: author `theme.json` (partial is fine, defaults fill in), run
  `build_kit.mjs`, open `demo.html` in a browser or serve it headlessly.

Gate: `demo.html` renders and matches intent, or the user approves the
`theme.json` values.

## Phase 2 · Integration

Owner: `uiux-theme-kit-consumer`.

- tokens.css before glass.css; data attributes on `<html>`; background
  mounted once on `body`; app content wrapped in `.tz-scope`; components
  built from `.glass` + `tz-*` anatomy copied from `demo.html`.

Gate: the app boots with the kit chrome, no console errors, glass blur
visibly affects content dragged beneath a panel (or backdrop-filter is
confirmed active in computed styles).

## Phase 3 · Icons

Owner: `uiux-icon-librarian`.

- Search with one or two concrete words; keep one set (and one style) per
  UI; pack with `icon_search.py pack`; wire through `icons.js` or the kit's
  customGlyphs; strip hardcoded stroke-widths unless the set is fill-based.

Gate: every icon in the UI renders from the pack, inherits `color`, and the
license list is recorded.

## Phase 4 · Background

Owner: `uiux-interactive-background`.

- Confirm the exported physics match `theme.json`; pointer reaction works;
  `enabled: false` cleanly hides it if the design calls for that; custom
  patterns use 24-grid paths.

Gate: canvas present at z 0, UI interactive above it, no animation when the
tab is idle beyond the expected frame loop.

## Phase 5 · Verification

Owner: `uiux-verification`.

- Run `audit_tokens.py` on app code (kit files auto-excluded). Walk
  `checklists/kit-integration.md` and `checklists/licensing.md`.

Gate: audit exit 0, checklist items pass, evidence (screenshot, served
demo, or DOM/computed-style assertions) captured.

## When phases collapse

Small asks collapse to one phase; still run its gate. "Give me a trash icon"
is Phase 3 alone but still ends with a valid SVG and a license line.

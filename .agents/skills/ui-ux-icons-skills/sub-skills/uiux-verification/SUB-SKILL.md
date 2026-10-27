---
name: uiux-verification
description: "Prove theme-system work is actually done: kit integration checklist, tokens-only styling audit (audit_tokens.py), icon consistency, and licensing obligations. Use before claiming any theming, kit application, or icon work is complete."
---

# UI/UX Verification

## Purpose

Convert "it should look right" into evidence. Nothing in this pack is
complete until the relevant checklist passes and the audit script agrees.

## The gate script

```bash
python3 scripts/audit_tokens.py path/to/project
python3 scripts/audit_tokens.py path/to/project --include-kit   # rare
```

Scans css/html/js/mjs/ts/tsx/jsx/svelte/vue for hardcoded color literals
(hex, rgb/rgba, hsl/hsla), skipping the seven generated kit files,
node_modules, dist, build, minified files. Lines containing `var(--`,
`currentColor`, or `url(#` are allowed (token plumbing), and a
`@allow-color` comment on a line whitelists a justified exception. Exit 0
clean, 1 on violations; use the exit code as the gate and paste the output
into the report.

## Checklists

Walk these from `references/checklists/` before sign-off:

- `kit-integration.md` · load order, data attributes, background mount and
  z-model, glass actually refracting, tz anatomy, demo.html comparison.
- `licensing.md` · which icon sets shipped and whether the Solar credit and
  LobeHub nominative-use rules are satisfied; kit font stacks noted.

Icon consistency (fold into the report): one set and one style per UI,
every icon rendered from the pack or icons.js, all bodies currentColor
unless a baked color was explicitly requested, stroke handling deliberate.

## Evidence standards

- Rendered evidence beats reading code: a served demo.html or app page
  checked in a browser, DOM/computed-style assertions, or pixel sampling
  (see `uiux-app-runner-mcp/references/sandbox-testing.md` for container
  patterns; screenshots from headless-shell can render blank, so prefer
  DOM assertions).
- The glass check is physical: place a saturated element behind a panel
  and confirm sampled panel pixels shift, or at minimum confirm
  `backdrop-filter` is present in computed styles and the panel sits above
  a visible background.
- Record the audit command and its exit code verbatim.

## Final response

Report checklist outcomes item by item (pass/fail/skipped with reason),
the audit output and exit code, icon consistency notes, licensing lines,
and any accepted exceptions with their justification.

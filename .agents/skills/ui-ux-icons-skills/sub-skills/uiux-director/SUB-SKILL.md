---
name: uiux-director
description: "Entrypoint and orchestrator for UI/UX theme-system work. Use for any broad request: theme an app end to end, design and apply a kit, pick icons for a build, or unclear scope. Owns intake, sub-skill routing, phase ordering, ledgers, and completion gates."
---

# UI/UX Director

## Purpose

Turn a loose request ("make my app look like this", "theme my build",
"design me a dark glass UI with icons") into an ordered, verifiable plan
across the specialist sub-skills, and refuse to call the work done until the
gates pass.

## Intake (answer these before routing)

1. **Is there already a kit?** A folder or zip containing `theme.json` plus
   `tokens.css`/`glass.css`/etc. is a kit. If yes, the kit is law: route to
   `uiux-theme-kit-consumer` and do not redesign anything.
2. **Is the user designing?** No kit yet, or "change the theme": route to
   `uiux-theme-kit-authoring`. Prefer editing `theme.json` and regenerating
   over hand-editing generated files.
3. **Icons in scope?** Any icon selection, extraction, or custom glyph work
   goes through `uiux-icon-librarian`; never invent SVGs freehand when the
   40k library is sitting in `assets/repos/`.
4. **Does the target need the live apps or MCP?** Only when the user wants
   the GUI, the kit library folder, or agent access via MCP: route to
   `uiux-app-runner-mcp`. The standalone scripts cover generation and icon
   search without booting anything.

Read `references/phase-os.md` before running a multi-phase job.

## Phase flow (broad work)

1. **Acquire or author the kit.** Consumer path: read the kit's own
   `AGENT_README.md` and `theme.json` first. Authoring path: write or edit a
   `theme.json`, generate with `build_kit.mjs`, open `demo.html` as the
   target.
2. **Integrate.** Load order, data attributes, background mount, z-model,
   panel anatomy per `uiux-theme-kit-consumer`.
3. **Icons.** Search, pack, and wire glyphs per `uiux-icon-librarian`; keep
   one set per UI for coherence; record licenses.
4. **Background.** Confirm mount, physics, and any custom patterns per
   `uiux-interactive-background`.
5. **Verify.** Run `uiux-verification` checklists and `audit_tokens.py`.
   Screenshots or a served `demo.html` comparison beat assertions.

Keep a small ledger in the final report: which sub-skills and references
were loaded (yes/no and why), which scripts ran with what result, and which
gates passed.

## Hard rules the director enforces

- A received kit is a hard spec: no restyling, no "improving" the aesthetic,
  no replacing tokens with hardcoded values.
- Tokens-only styling everywhere; `audit_tokens.py` exit 0 is the proof.
- Inline currentColor SVG only; no icon-library dependencies; no emojis in
  code, UI copy, or markdown.
- Dark-first; background at z 0, UI at z 1 or higher.
- Licensing obligations (Solar CC BY 4.0 credit, LobeHub trademark caveat)
  appear in the final report whenever those sets are used.

## Common failure modes

- Rebuilding the aesthetic from memory instead of loading the kit files.
- Sprinkling hex colors into components "temporarily".
- Pulling an npm icon package because searching felt slower.
- Mounting the background per-view instead of once on `body`.
- Declaring success from code reading instead of a rendered check.

## Final response

Report: the routing decisions and ledger, files produced or changed, script
outputs (kit generation, icon pack, tokens audit), verification evidence,
licensing notes, and remaining risks.

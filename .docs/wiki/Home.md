# FormPromo

FormPromo is the Form family's promo app. A Promo Kit (your images, video, audio, logos, a style, the product's information and sourced claims) and a template become a promo: previewed in the window, rendered to MP4, or written as a real FormCut or FormVFX project (the target app must be installed, because it writes the project).

The same engine answers the window, the `./formpromo` command line and an MCP server with 37 tools, so a person and an agent make the same films. Every claim a film makes needs a source, and a claim without one stops the build.

**Current version:** v2.16.0 · **Stack:** Python 3.11+ and FastAPI (engine), vanilla TypeScript and Vite (window), Rust and Tauri 2 (desktop shell), Kotlin and Chaquopy (Android shell), headless Chromium and FFmpeg (film render) · **Platforms:** macOS, Windows, Linux, Android (in testing), web (the window from source in a browser)

## Status at a glance

| Area | State |
|---|---|
| Kits, style, info and claims, templates, template editor, preview | Stable, in daily use on desktop |
| Film render (MP4) on desktop | Stable: headless Chromium draws every frame, FFmpeg encodes |
| FormCut, FormVFX and FormEncoder hand-offs | Working; each needs that app installed, because it writes the project |
| MCP server (37 tools), consent gate, `agents install` | Stable; CI runs the MCP and consent tests |
| Providers and the Assistant (v2.14.0) | **In testing**: live provider calls were not run for the release |
| Own titlebar on Linux and Windows (v2.14.0) | **In testing**: not run on a real Linux or Windows desktop for the release |
| Desktop updater | **Off** until `plugins.updater.pubkey` in `src-tauri/tauri.conf.json` holds the release key |
| Android app (since v2.14.0) | **In testing**: v2.16.0 was checked on a computer that imitates Android, not on a device; see [[Android]] |
| Tests | Engine (pytest), interface (vitest) and window smoke (Playwright) suites, all in CI; see [[Development-Workflow]] |

## Where to go

- Using the app: [[User-Manual]], then [[Manual-Home-and-Kits]] · [[Manual-Style-and-Info]] · [[Manual-Templates]] · [[Manual-Preview-and-Outputs]] · [[Manual-Agents-and-Assistant]] · [[Manual-Preferences-and-Shortcuts]] · [[Manual-Android]]
- New machine or new contributor: [[Getting-Started]]
- How the parts fit together: [[Architecture]]
- Subsystems: [[Engine]] · [[Window]] · [[Outputs-and-Films]] · [[Desktop]] · [[Android]] · [[Agents-and-MCP]]
- Conventions, CI and branches: [[Development-Workflow]] (and `.docs/BRANCHING.md`)
- Shipping a version: [[Releasing]]
- Something broke: [[Troubleshooting]]

The README in the repository is the full reference for commands, paths and ports.

## Editing this wiki

The source of truth is `.docs/wiki/` in this repository. Change pages there on a `docs/*` branch and merge the pull request. The `wiki` workflow (`.github/workflows/wiki.yml`) publishes `.docs/wiki` to the GitHub wiki on every push to `main` that touches it, so direct edits in the GitHub wiki UI are overwritten by the next publish. The GitHub wiki must have one page created by hand once before the first publish; until then the workflow stops and says so.

Changing a subsystem's contract means changing its page in the same pull request.

Formatting rule for every page: no emoji, and no em dash (use an interpunct `·`, a comma, a colon or parentheses).

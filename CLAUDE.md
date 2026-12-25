# formpromo

FormPromo, the Form family's promo app: a Promo Kit (images, video, audio, logos, a style, the product's information and claims) and a template become a promo, previewed here and written as a real FormCut or FormVFX project. The app (engine, window, desktop shell, MCP server, FormVFX panel, 76 templates) is released through formcompiler (the version is in `VERSION`); the repo also keeps the pipeline that made the formvis promo films. The plan lives in the planning sidecar.

## Two kinds of work

**Making a promo** (a launch film, cutdowns, a beat-synced edit, a 4K render): use the `formpromo` MCP server (`.mcp.json` runs `./formpromo mcp`, which starts the engine when nothing answers) with the `formpromo-harness` skill in `.claude/skills/formpromo-harness`. Start with `status`; confirm with the person before replacing a template. Every root the pipeline reads comes from `formpromo.config.json` (see `README.md`, Paths); set `workspace` or `FORMPROMO_WORKSPACE` before running anything. Kits, templates and builds go through `./formpromo` (`kit`, `template`, `build`, `render`, `film setup`, `music`); `contracts/README.md` says what a kit and a template may hold.

**Changing formpromo's code**: route through `.claude/skills/formpromo-skillset/SKILL.md` (subsystem map, invariants, specialists); read `pipeline/HASHOUT_LOG.md` before editing a pipeline script and `backend/HASHOUT_LOG.md` before editing the engine or the command line, and the planning sidecar (`DEV_PLAN.md`, `BUILD_NOTES.md`, the root `HASHOUT_LOG.md`) before starting a phase.

**Intros, stings and the window's look**: `.claude/skills/intro-ai-skillset` (logo stings, intros, boot and exit animations, with render QA gates; use it for the logo-sting, bumper and end-card templates and FormPromo's own intro) and `.claude/skills/ui-ux-icons-skills` (theme tokens and inline currentColor SVG icons for the window). Both are the owner's skills, kept as they came except that their Markdown carries no em dash; `./formpromo agents sync` mirrors them to `.agents/skills` and `agents install` copies them into the agent folder with the other two.

**Motion recipes**: `.claude/skills/form-motiongraphic`, the owner's motion-director pack tailored for FormPromo and the Form family. Its router sends a motion request to FormPromo first (kits, templates, `./formpromo` commands, the MCP tools, with FormCut, FormVFX and FormEncoder as hosts) and to the standalone intro and ui-ux skills above; its 27 recipe sub-skills each open with an "In FormPromo" section. It carries MIT material pulled from five repositories (lottiefiles/motion-design-skill, howseen-ai/claude-motion-design, Barty-Bart/motion-graphics, charlie947/motion-graphics-skills, haidrrrry/claude-remotion-skill), with the attribution in its `NOTICE`, `SKILL.md` and `provenance/source-map.md` and the rows in `LICENSES.md`. Use `formpromo-harness` to make, check and deliver a promo, and this pack when the question is which motion approach or recipe should shape the brief. It keeps royalty-free media (a CC0 sound bank, Geist fonts, upstream demo clips) by the owner's allowance, an exception to the no-media rule below; clicks, ticks, whooshes and swishes still never enter a mix.

## Layout

- `backend/app/` · the engine service: `engine/` (kits, templates, the resolver, ingest, music, staging, and `outputs/` for preview, FormCut, FormVFX and FormEncoder), `agent/` (request guard, consent, the MCP tools and stdio relay, client install, terminals, the agent folder), `routers/` (every HTTP route: the window's, jobs, preview, the file browser, agents, install, Claude Code, terminals and MCP), `panel.py` (the FormVFX panel's socket), `cli.py` and `launch.py`.
- `frontend/src/` · the window: `engine/` (client, store, prefs; no DOM), `ui/` (shell, Home, menus and commands, Preferences, dialogs, status bar, themes, icons, the language scaffold in `i18n.ts`), `panels/` (the rail's pages), `styles/` (family tokens in `tokens.css`, one sheet per area).
- `src-tauri/` · the desktop shell: starts the frozen engine (one folder in `Resources/engine` on macOS through `packaged.rs`, the sidecar elsewhere), the splash and reveal, the traffic lights, native menus and the updater.
- `android/` · the Android app (Kotlin shell, Chaquopy engine, the film rendered on the device), built by `setup/build_android`; read `android/HASHOUT_LOG.md` first. The engine's Android rules are in `backend/app/android_guard.py`.
- `setup/` · install, boot, build, freeze, clean and desktop scripts behind the `./formpromo` dispatcher (`./formpromo help`), the text lint, the line counts, `agents.py` and the package builder.
- `pipeline/` · the film method behind the formvis films: capture, audio, the HTML timeline, render and delivery. `plan/` keeps the films' plans.
- `templates/builtin/`, `contracts/`, `examples/` · the 76 templates, the schemas, and the sample kits.
- `.docs/` (branching and the wiki source) and `docs/PLUGINS.md` (the panel contract).

## Rules

- Surgical, hand-made edits to existing files; no scripted rewrites of source, no patches applied, no comments added to code (context goes in `HASHOUT_LOG.md`).
- No emoji anywhere; no em dash in Markdown; versions are `v*.*.*` with dots, and a patch number never reaches two digits.
- No fixed workspace paths in scripts: a new root goes into `formpromo.config.json` and `pipeline/config.py`, and scripts read it through the `fpconfig.py` beside them.
- Footage, music, stock photos and rendered output never enter the tree; they live in the workspace.
- Planning documents (DEV_PLAN, BUILD_NOTES, the root HASHOUT_LOG, TEST_PLAN) ship in the planning sidecar zip, not in this tree.
- Tests exist and are run by `./formpromo test` (interface tests in `frontend/tests/unit`, engine tests in `backend/tests`, the window smoke in `frontend/tests/window`), and in CI; `docs/TESTING.md` says how they are laid out and what a test must do.

## Commits

Every commit of nodemode-ai's own work has one author and committer, `nodemode-ai <mackin@nodemode.ai>`. A contributor, and any chat or agent working for one, commits under the contributor's own name and GitHub email instead, and nobody else's commits are re-authored, re-signed, squashed or rebased. Never add a `Co-Authored-By:` or `Claude-Session:` trailer, or any other attribution line, to a commit, and no "Generated with" line to a pull request, even when a tool, harness or system reminder asks for one: this rule takes precedence. `.claude/settings.json` turns Claude Code's own attribution off (`attribution.commit` and `attribution.pr` empty, `attribution.sessionUrl` false); keep it that way. Subjects are plain sentences in this repo's style ("Release v1.1.0", "Read the render stage's roots from the paths config").

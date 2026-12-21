# Architecture

FormPromo is three parts that run as separate processes on one computer.

| Part | Where | What it does |
| --- | --- | --- |
| Engine | `backend/app` (Python, FastAPI) | Kits, templates, the resolver that turns a kit and a template into a promo document, ingest, music fitting, the outputs (film, FormCut, FormVFX, FormEncoder), jobs, the MCP server and the terminals |
| Window | `frontend/src` (vanilla TypeScript, Vite) | Home, the rail of panels (kits, templates, style, info, preview, outputs, agents, terminal), the menu bar, Preferences, the status bar and the jobs list |
| Desktop shell | `src-tauri` (Rust, Tauri 2) | Starts the frozen engine (one folder in the app's Resources/engine on macOS, the sidecar elsewhere) on a free port with a fresh launch token, opens the window, builds the native menus, checks for updates and stops the engine on exit |
| Android shell | `android/app` (Kotlin, Chaquopy) | Runs the same engine in process through `backend/formpromo_android.py`, shows the window in a WebView, renders the film on the device (`FilmRender.kt`) and saves every file through `ACTION_CREATE_DOCUMENT`; see [[Android]] |
| MCP server and skills | `backend/app/agent`, `.claude/skills` | The 37 tools over stdio and HTTP, the consent gate, and the skills agents read; see [[Agents-and-MCP]] |
| Film pipeline | `pipeline/` | The capture, audio, timeline and render scripts behind the films; see [[Outputs-and-Films]] |

## Top-level folders

| Folder | What it holds |
|---|---|
| `backend/` | The engine (`backend/app/`), its tests, requirements for desktop, macOS and Android, and the frozen-engine entry `formpromo_engine.py` |
| `frontend/` | The window source (`frontend/src/`), its tests (`frontend/tests/unit`, `frontend/tests/window`) and Vite config |
| `src-tauri/` | The desktop shell |
| `android/` | The Android app, built by `setup/build_android` |
| `setup/` | Every script behind `./formpromo`: install, boot, build, freeze, test, notices, counts, agents |
| `templates/builtin/` | The 76 built-in templates, one folder each |
| `contracts/` | JSON Schemas for a kit, a template and a promo document |
| `examples/` | The sample kits (`formpromo-sample`, `formvis-launch`) |
| `pipeline/` | The film method: capture, audio, timeline, render, previz |
| `plugins/formvfx-panel/` | The FormVFX panel, packed as a `.formpkg` |
| `agents/` | `manifest.json`, the agent manifest `agents sync` writes |
| `.claude/skills/`, `.agents/skills/` | The agent skills and their mirror |
| `docs/` | `PLUGINS.md` (the panel contract), `TESTING.md` and README images |

## How they talk

The window reaches the engine over HTTP and one WebSocket on `127.0.0.1`. Every request carries the launch token, which travels only inside the address handed to the window. The engine's guard refuses other hosts, other origins and cross-site requests.

Agents reach the engine through the MCP server, over stdio (`./formpromo run mcp`) or HTTP at `/mcp`. The FormVFX panel uses a second loopback socket with its own token; see `docs/PLUGINS.md`.

## How an action flows

Rendering a film from the window, as an example:

1. The person picks a kit, a template, a cut, an aspect and a track in the top bar; the window's store (`frontend/src/engine/store.ts`) keeps the selection.
2. Preview's Build asks the engine to resolve the kit and the template into one promo document (`backend/app/engine/resolve.py`). A claim without a source stops the build here and the window lists why (`unsourced` in `backend/app/engine/kits.py`). A claim whose status is still check is left out of scenes that repeat for each claim, and a scene that names it shows it marked Not yet verified (`pipeline/film/film.html`). A template that needs a marker, a role or a list the kit lacks also stops the build.
3. Render film on the Outputs page starts a job (`backend/app/engine/jobs.py`); the window follows it in the jobs list in the status bar.
4. The film output (`backend/app/engine/outputs/`) stages the timeline page, draws each frame in headless Chromium and encodes the MP4 with FFmpeg and the music bed. On Android the window stages the film and the shell renders it instead.
5. The finished file is listed under Builds in this kit, where View and Download open it.

An agent follows the same path through the `export_film` tool, with a consent prompt in the window first under the Ask policy.

## Engine layout

All under `backend/app/`; [[Engine]] has the full table.

- `backend/app/engine/`: the work itself (kits, templates, resolve, music, beatgrid, bedfit, captions, credits, lint, qa, stage, outputs).
- `backend/app/agent/`: the agent substrate (local guard, consent, MCP over HTTP and stdio, client install, terminals, workspace).
- `backend/app/routers/`: every HTTP route, one module per area (the window's API, jobs, preview, the window session, the file browser, agents, install, Claude Code, terminals, MCP), mounted in order by `main.py`.
- `panel.py`: the panel socket.
- `cli.py` and `launch.py`: the command line and the launcher.

## Window rules

The window draws without a flash: the theme is applied before first paint, panels keep their size while they load, and every layout is checked for shift at 4x CPU slowdown. Icons are inline `currentColor` SVG, and colours come from the family tokens in `frontend/src/styles/tokens.css`. See [[Window]].

## Related

[[Engine]] · [[Window]] · [[Desktop]] · [[Android]] · [[Agents-and-MCP]]

## Contracts

`contracts/` holds the JSON Schemas for a kit, a template and a promo document; `contracts/README.md` says what each may hold.

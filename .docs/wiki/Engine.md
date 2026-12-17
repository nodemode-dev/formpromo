# Engine

The engine is FormPromo's Python service (FastAPI). It owns every kit, template, build and job, and it is the only part that reads or writes the workspace. The window, the command line, the MCP server, the FormVFX panel and the Android shell all go through it, so there is one implementation of each action. It listens on `127.0.0.1` only (port 8350 by default, `FORMPROMO_PORT`; the desktop shell picks a free port).

## Layout

| Path | What lives there |
|---|---|
| `backend/app/main.py` | The FastAPI app; mounts the routers in order |
| `backend/app/server.py`, `backend/app/launch.py` | `./formpromo serve` and the launcher behind `./formpromo` and `./formpromo dev` |
| `backend/app/cli.py` | The promo command line: `kit`, `template`, `build`, `render`, `export`, `encode`, `outputs`, `film`, `timeline`, `capture`, `lint`, `beats`, `check-film`, `sheet`, `music` |
| `backend/app/engine/kits.py`, `ingest.py` | Kits: create, add files with licence and role, check, the sourced-claims rule (`unsourced`) |
| `backend/app/engine/templates.py`, `catalog.py`, `posters.py` | Built-in and user templates, `.fptemplate` import and export, gallery posters |
| `backend/app/engine/resolve.py` | Kit plus template plus cut into one promo document |
| `backend/app/engine/music.py`, `beatgrid.py`, `bedfit.py` | Music tracks, the beat grid and bed cutting for each cut |
| `backend/app/engine/captions.py`, `credits.py`, `motion.py`, `lint.py`, `qa.py`, `sheets.py` | Captions, the credits list, motion profiles, motion lint, post-render checks and review sheets |
| `backend/app/engine/stage.py`, `jobs.py` | Staging a build for the preview and the render queue (`wait: false` jobs for agents) |
| `backend/app/engine/outputs/` | Film, loop, preview, FormCut, FormVFX and FormEncoder outputs; see [[Outputs-and-Films]] |
| `backend/app/engine/sample.py` | The sample kit, copied into the workspace on first use |
| `backend/app/routers/` | HTTP routes: `api.py` (the window's API), `jobs.py`, `preview.py`, `window.py`, `files.py`, `agents.py`, `install.py`, `claude.py`, `terminal.py`, `assistant.py`, `mcp.py` |
| `backend/app/agent/` | Request guard, consent, MCP tools, stdio relay, client install, terminals; see [[Agents-and-MCP]] |
| `backend/app/providers.py`, `form_secrets.py` | Language model providers and the family key store |
| `backend/app/formportal_paths.py` | Finds FormCut, FormVFX and FormEncoder where FormPortal installed them |
| `backend/app/ffmpeg_fetch.py`, `ffmpeg_record.py` | The pinned FFmpeg download for the desktop and the SHA-256 record the Android build also reads |
| `backend/app/android_guard.py` | Every Android rule in one place |
| `backend/app/panel.py` | The FormVFX panel's loopback socket (`docs/PLUGINS.md`) |
| `backend/formpromo_engine.py` | Entry of the frozen engine for the desktop app |
| `backend/formpromo_android.py` | Entry under Chaquopy on Android |

## How it works

At start the engine reads its roots (workspace, kits, user templates, data folder, agent folder) from `formpromo.config.json` and the environment (`FORMPROMO_WORKSPACE` and friends), and reports them to the window, which shows them in Preferences, General, Settings Storage. The window claims its session once with a one-time code and then sends a window key with every request; pictures, files and streams load through short-lived signed addresses. Outside agents use the agent key written to `mcp-agent.key` in the data folder at each start.

A build resolves the kit and the template for one cut into a promo document that matches `contracts/promo-document.schema.json`. The preview, the render and every hand-off read that one document, so they agree. Long work (render, export, encode) runs as a job; the window and agents poll it, and stopping the engine stops every job it started.

## The contract

1. Every new action is an engine function first, then a route, a CLI verb and, where useful, an MCP tool that all call it.
2. Kits, templates and promo documents must validate against the schemas in `contracts/`; change the schema and `contracts/README.md` together.
3. A claim with no source never reaches a film. Do not add a path around `unsourced`.
4. Writes go through `backend/app/engine/jsonfile.py` (a temporary file, then replace) so two saves cannot collide.
5. Anything that cannot run on Android is refused in `android_guard.py`, not in the caller.
6. Context for a change goes in `backend/HASHOUT_LOG.md`, not in code comments.

## Gotchas

- Footage, music and renders never enter the repository; set `workspace` or `FORMPROMO_WORKSPACE` first.
- Music analysis and the film seam check start a separate Python program, which Android cannot do.
- The engine refuses other hosts, other origins and cross-site requests (`backend/app/agent/local_guard.py`); a tool that calls it from elsewhere must go through MCP with the agent key.

## Related

[[Architecture]] · [[Window]] · [[Outputs-and-Films]] · [[Agents-and-MCP]]

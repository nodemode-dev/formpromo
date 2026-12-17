# Outputs and Films

An output turns one promo document into something you can use: a film, a loop, a staged preview, or a project in another Form app. The film itself is a deterministic HTML timeline (`pipeline/film/film.html`) drawn frame by frame, with the music bed deciding every cut. This page covers the outputs in the engine and the film pipeline behind them.

## Layout

| Path | What lives there |
|---|---|
| `backend/app/engine/outputs/base.py` | The output interface and `Peer`, which finds and starts a host app's engine |
| `backend/app/engine/outputs/film.py` | Film: stage, draw every frame in headless Chromium, encode the MP4 with FFmpeg and the bed |
| `backend/app/engine/outputs/loop.py` | Loop: GIF or WebM made from a desktop film render |
| `backend/app/engine/outputs/preview.py` | The staged preview the window's player loads |
| `backend/app/engine/outputs/formcut.py`, `formvfx.py`, `formencoder.py` | Hand-offs: a `.fc` project written by FormCut, a `.fvxproj` written by FormVFX, delivery files encoded by FormEncoder |
| `backend/app/engine/outputs/camera.py`, `program.py` | Shared camera moves and program lookup |
| `pipeline/film/` | `film.html`, the timeline page every output renders, and `render.py` |
| `pipeline/render/`, `pipeline/timeline/` | The frame renderer and the `seekToFrame` timeline tools (`./formpromo timeline ...`) |
| `pipeline/audio/` | Beat grid, bars, bed cutting and analysis (`analyze.py`, `grid.py`, `beds.py`) |
| `pipeline/capture/` | Stepped capture of any web app, smoothness checks and redaction (`./formpromo capture ...`) |
| `pipeline/previz/` | Previsualisation helpers |
| `pipeline/config.py` | The roots every pipeline script reads, through the `fpconfig.py` beside each script |
| `plugins/formvfx-panel/` | The FormVFX panel that lays a promo into an open FormVFX project; contract in `docs/PLUGINS.md` |

## How it works

1. A build writes the promo document (`backend/app/engine/resolve.py`).
2. The film output stages the page and the document, starts `pipeline/film/render.py` in its own process group, and seeks each frame with the page's `seekToFrame`. FFmpeg writes `<name>.partial.mp4` and the file is moved into place only when FFmpeg ends cleanly, so a cancelled or failed render never replaces the film already there.
3. On Android there is no headless Chromium: the window stages the film through `/api/preview` and the shell's `FilmRender.kt` draws each frame in a WebView and pipes the pixels to FFmpeg from the APK. See [[Android]].
4. A hand-off (FormCut, FormVFX, FormEncoder) asks that app's engine to write its own project. `Peer` looks for the app where FormPortal recorded it, in the apps folder FormPortal names, then in the usual install folders, or where `FORMCUT_URL`, `FORMVFX_URL` or `FORMENCODER_URL` point.

## The contract

1. Every output reads the promo document only; it must not reach back into the kit for something the document lacks.
2. A new output registers in `OUTPUTS` in `backend/app/engine/outputs/__init__.py` and appears in `./formpromo outputs`, the Outputs page and the MCP export tools at once.
3. Partial files are written beside the target and renamed at the end; never write the final name first.
4. Renders follow their engine: when the engine is gone the render stops itself (`watch_parent` on macOS and Linux).
5. Pipeline scripts read every root through `fpconfig.py`; no fixed home or scratch paths (`setup/paths_check.py` fails CI).

## Gotchas

- Text fitting in the templates assumes Inter's widths, so a much wider or narrower kit font may fit differently.
- Clicks, ticks, whooshes and swishes never enter a mix.
- The FormVFX panel package must build the same bytes twice (`./formpromo packages --check` in CI).

## Related

[[Engine]] · [[Manual-Preview-and-Outputs]] · [[Android]]

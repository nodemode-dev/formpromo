<p align="center">
  <img src="assets/formpromo_icon_macos.png" width="160" height="160" alt="FormPromo app icon">
</p>

# FormPromo

![version](https://img.shields.io/badge/version-v2.9.2-f97316) ![license](https://img.shields.io/badge/license-GPL--3.0-3A7BFF)

FormPromo is the Form family's promo app: a kit of your images, video, music, style and claims, one of 76 templates, a preview, and a real FormCut or FormVFX project, a rendered film or a FormEncoder delivery at the end, in a desktop window, from the command line, from an agent over MCP, or from a panel inside FormVFX. The repo also keeps the pipeline that made the formvis promo films (2:19, 67 s, 26 s, music-synced, 1080p and 4K), the method the templates grew from. Every shot is the real app, recorded frame by frame in headless Chromium; the edit is a deterministic HTML timeline rendered frame by frame; the music decides every cut.

Agents load `.claude/skills/formpromo-harness/SKILL.md` to make promos and `.claude/skills/formpromo-skillset/SKILL.md` to change the code.

## Quick start

```bash
./formpromo_oc_install && ./formpromo
```

`./formpromo` with no arguments builds `frontend/dist` when it is missing (Node 20.19 or newer), starts an engine on a free port with a fresh launch token, and opens the window: the installed FormPromo app (or `FORMPROMO_APP`, or `src-tauri/target/release/formpromo`), else a Chromium-family browser in app mode, else your default browser. The token travels only inside the address handed to the window; it is never printed or logged. Closing the window stops the engine. `FORMPROMO_BROWSER` names a browser to use and `FORMPROMO_BROWSER_ARGS` adds flags to it. `./formpromo dev` runs the engine and Vite together; `./formpromo serve` runs the engine alone. `./formpromo help` lists every verb.

## Agents

```bash
./formpromo serve                     # the engine on http://127.0.0.1:8350, this computer only
./formpromo mcp                       # the MCP server on stdio; starts the engine headless when nothing answers
./formpromo agents install            # add the server and the harness skill to Claude Code, Codex and Cursor (claude-desktop by name)
./formpromo agents status             # clients found, the consent policy, skills in step
./formpromo agents policy allowed     # or ask (the default) or blocked
./formpromo agents sync               # regenerate the skill's tool and template references; --check fails on drift
./formpromo claude                    # Claude Code in the agent folder (~/FormPromo/Agent), with this server and the harness skill
```

The engine also runs terminals for the window (`/api/terminal`, one shell, Claude Code, Codex or Cursor per tab, always in the agent folder; `FORMPROMO_TERMINAL=0` turns them off). An agent can open its own with `terminal_open`, which asks the person every time.

## Desktop

The desktop app, start to finish: `./build_app` in the root folder (macOS and Linux; `build_app.bat` on Windows), as in the other Form family apps. It checks the tools (Python 3.11, Node 20.19, Rust, installed with rustup when missing, and on Linux the WebKit build packages), installs the engine and the window, freezes the engine, runs `tauri build`, packs a disk image and copies FormPromo into Applications on macOS (`--no-install` to leave it), or makes a .deb on Linux (`--bundles deb,rpm,appimage` for more, `--install` to install it); `--open` opens it, `--clean` rebuilds from nothing, and every step goes to `build_app.log`. Step by step: `./formpromo install-desktop` once, then `./formpromo desktop build [--config FILE] [--target TRIPLE]` (frontend, the frozen engine, `tauri build`; bundles land in `src-tauri/target/**/bundle`). `./formpromo desktop dev` runs the shell against a dev engine.

The engine is frozen with PyInstaller. On macOS it is one folder (`src-tauri/engine`), which `tauri.macos.conf.json` ships as `Resources/engine` and the shell starts by path, so a launch does not unpack the engine to a temporary folder first; with `APPLE_SIGNING_IDENTITY` set, PyInstaller signs every binary in it with the app's entitlements. On Windows and Linux it is one file, the sidecar in `src-tauri/binaries`.

The app checks the `formpromo-updates` feed in nodemode-ai/formcompiler at start and offers a newer version in a dialog, once `plugins.updater.pubkey` in `tauri.conf.json` holds the release signing key; with the key empty no check is made.

The icon set is the desktop app's; `src-tauri/tauri.conf.json` points at it:

```json
"bundle": {
  "icon": [
    "icons/32x32.png",
    "icons/128x128.png",
    "icons/128x128@2x.png",
    "icons/icon.icns",
    "icons/icon.ico"
  ]
}
```

To regenerate the set after editing the master: `npx tauri icon assets/formpromo_icon_macos.png` (writes to `src-tauri/icons/`; keep the desktop and Store files and delete the `android` and `ios` folders it also writes).

## Command line

```bash
./formpromo install                               # backend/venv with the engine's packages (formpromo_oc_install)
./formpromo doctor                                # what is installed, and whether the engine answers
./formpromo template list                         # built-in and your own templates
./formpromo kit new my-app --product "My App"     # an empty kit under the kits root
./formpromo kit add my-app shots/*.png --licence "Owner's capture" --role backdrop
./formpromo kit check my-app
./formpromo build --kit examples/formvis-launch/kit.json --template launch-film --cut c26 --track graphite-run
./formpromo music cut my-app --track my-track --template social-teaser   # a bed of the track for every cut of a template
./formpromo music fit ~/music/track.mp3 --seconds 30 --drop-at 6   # any track, any tempo: cut on its own bars, drop placed, .wav + .json markers
./formpromo export film --kit my-app --template feature-spotlight --cut s30 --out ~/Promos/spotlight.mp4
./formpromo export formcut --kit my-app --template feature-spotlight --cut s30 --aspect 9:16 --out ~/Promos
./formpromo export formvfx --kit my-app --template feature-spotlight --cut s30
./formpromo encode --kit my-app --template feature-spotlight --cut s30 --aspects 16:9,9:16
./formpromo outputs                               # preview, formcut, formvfx, formencoder: which are ready here
./formpromo template duplicate launch-film my-launch --name "My launch"
./formpromo template export my-launch             # my-launch-1.0.0.fptemplate, the same bytes every time
./formpromo film setup                            # copy the render stage into the film root
./formpromo render --kit examples/formvis-launch/kit.json --template launch-film --cut c26 --track graphite-run --frames 0,120,600
```

`export film` renders the finished MP4 itself, with the bed: the takes play with the camera punching in on each click, the type rises word by word, feature beats alternate between a type card and a split, frames carry motion blur, synthesised sound design sits under the bed, and the ending is the formvis film's; it needs only ffmpeg and the Chromium that Playwright brings. `export formcut` builds and then has FormCut write a real `.fc` project (the kit's media imported, one track per layer, the bed under it, each take carrying the film's camera moves and each line its rise as keyframes); FormCut is found through `FORMCUT_URL`, its `engine.json` or port 8040, and started headless when closed (`FORMCUT_ENGINE` names its engine command when it is not installed in the usual place). `export formvfx` has FormVFX write a `.fvxproj` with the text slots as Template Controls (`FORMVFX_URL`, its `engine.json`, port 8250, `FORMVFX_ENGINE`), and refuses while FormVFX has unsaved work open. `encode` has FormCut write a project per aspect and FormEncoder render, encode and verify it (`FORMENCODER_URL`, its `engine.json`, port 8270, `FORMENCODER_ENGINE`). `./formpromo outputs` lists what is ready. `build` writes the promo document beside the kit (`builds/<cut>__<track>.document.json`); `--stage` also adds it to the film root's `data/documents.js`, which the timeline plays instead of `data/versions.js`. Every command says what is wrong in words and exits 1 when it cannot do the job.

## FormVFX panel

`plugins/formvfx-panel` is a panel for FormVFX's extension host: pick a kit and a template inside FormVFX and the promo is laid into the open project as one undo step, or placed into the composition that is open. It talks to the running engine on a second, token-guarded loopback socket (`backend/app/panel.py`) that publishes `panel.json` beside `engine.json`; builds pass the same consent gate as an outside agent (`panel:formvfx-panel`). The panel cannot start the engine: open FormPromo first. `FORMPROMO_PANEL=0` turns the socket off.

```bash
python3 setup/build_packages.py            # writes builds/packages/formpromo-formvfx-panel.formpkg
python3 setup/build_packages.py --check    # builds twice and fails when the bytes differ
```

Install the `.formpkg` from FormVFX's extensions panel (or FormPortal). The package is a stored zip with fixed dates, so two builds are byte identical.

## Tests

```bash
cd backend && venv/bin/pip install -r requirements-test.txt && venv/bin/python -m pytest tests -q -p no:cacheprovider
```

`backend/tests` holds the family test layers this app takes (F1 guard, F2 consent, F3 MCP, F4 versions, F5 boot, F9 strip profiles), copied from the family templates with only `conftest.py`'s config block changed. `checks.yml` runs them on main, on `compile_v*` branches and on pull requests into main.

`frontend/tests/window` holds F7, the window smoke, copied from the family template with only its config block changed. It serves the built window (`npm run build` first) from an engine on a free port with empty data, kits and workspace folders and a fixed launch token, opens it in Chromium at 4x CPU slowdown and a slow network, and fails on a missing title, a refused or failed request, a console or page error, or any layout shift. It needs Playwright and its Chromium, and the `window` job in `checks.yml` installs both:

```bash
cd frontend && npm ci && npm run build && cd ..
pip install -r backend/requirements.txt pytest==9.1.1 playwright==1.63.0 && python -m playwright install chromium
python -m pytest frontend/tests/window -q -p no:cacheprovider
```

In this repository `.mcp.json`, `.codex/config.toml` and `.cursor/mcp.json` already run `./formpromo mcp`. Read-only tools never ask. A changing tool asks once per agent per session in the FormPromo window, and replacing a template asks every time. With no window open and the policy at ask, an outside agent is told to open FormPromo to approve. The engine answers only this computer's own window and agents: other hosts, other origins and cross-site requests from web pages are refused.

## Ports

| Service | Address | Notes |
| --- | --- | --- |
| Engine | http://127.0.0.1:8350 | `FORMPROMO_PORT`; 0 picks a free port; `engine.json` in the data folder says which |
| Window (dev) | http://localhost:5350 | the interface through Vite (`./formpromo dev`) |
| Window (preview) | http://localhost:5351 | `npm run preview` in `frontend/` |

The MCP server runs over stdio (`./formpromo mcp`) and over HTTP at the engine's `/mcp`.

## Releases

formcompiler (nodemode-ai/formcompiler, `apps/formpromo.json`) builds and publishes FormPromo; this repository never uploads a release itself.

1. Bump the version everywhere it is written (`VERSION`, `backend/app/__init__.py`, `frontend/package.json` and its lock, `frontend/src/version.ts`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` and its lock, the README badge; `frontend/index.html` takes it from `frontend/package.json` at build time) and add the version's section to `CHANGELOG.md`; the F4 test fails when they disagree.
2. Commit "Release vX.Y.Z" on main and let `checks.yml` pass on it.
3. Cut `compile_vX.Y.Z` from that commit and push it. formcompiler waits for a green `checks` run at the branch's commit, runs `install`, `install-desktop` and `desktop build` on macOS, Linux and Windows, builds the panel package with `setup/build_packages.py --out builds/packages`, and drafts the release `formpromo-vX.Y.Z` with the installers, the `.formpkg`, `SHA256SUMS.txt` and this changelog section as its notes.
4. Publish the draft. The catalogue feed then lists FormPromo in `apps.json` and the panel in the signed `extensions.json`, where FormPortal finds both.

## Your own timeline page

A film cut by hand as one HTML page (the formvis films' method, used since for other apps) renders and delivers through the command line instead of a copy of `render.py`:

```bash
./formpromo timeline render film/timeline.html                       # every frame -> film/out/timeline/f00000.jpg ..., resumable
./formpromo timeline render film/timeline.html --frames 0,270,1500    # test stills
./formpromo timeline render film/timeline.html --query '?cut=30'      # another cut of the same page -> film/out/timeline-cut-30
./formpromo timeline render film/timeline.html --shards 2             # two browsers over halves of the range
./formpromo timeline deliver film/out/timeline-cut-30 film/out/promo_30s.mp4 --audio audio/mix.wav --max-mb 30
./formpromo timeline deliver --check film/out/promo_30s.mp4 --audio audio/mix.wav --frames 900
```

The page's contract: `window.seekToFrame(f)` draws frame `f` from the frame number alone (it may return a promise, awaited before the shot), `window.TOTAL_FRAMES` is the frame count, and `window.__ready`, an array of promises, holds whatever must load first; `window.FPS` is read when set (30 otherwise). A page with other names passes them: `--ready 'window.ready' --total 'window.TOTAL'`; `--clip '#c'` captures one element (a canvas) instead of the viewport; `--size 1080x1920` and `--scale 2` set the viewport and device scale. Any console error stops the render. The frames folder carries `render.json` (page, size, scale, frame count, fps), so `deliver` knows what to expect and a second render into the same folder from another page or size is refused unless `--force`.

`deliver` encodes H.264 at CRF 16 with `+faststart` and bt709 tags, and when the file comes out over `--max-mb` (30 by default) it encodes again in two passes at the bitrate that fits. It then gates the file and exits 1 unless every gate passes: the exact frame count, audio within 50 ms of the frame count, under the budget, and the bed's offset in the film 0 ms by cross-correlating 50 ms envelopes. Without `--audio` the film is silent and the music gates are skipped.

## Capturing any web app

The formvis takes boot through `drivers.FormvisDriver` (it waits for `window.formvis.engine`); any other app records through the generic driver, from a takes file:

```bash
./formpromo capture take takes.json                  # every take -> rec/<slug>/f/00000.jpg ..., shot.json, concat.txt
./formpromo capture take takes.json --only t_pullback
./formpromo capture smooth rec/t_pullback --strict   # repeated frames and jumps, exit 1 on either
./formpromo capture redact rec/c7_tideplay --spec takes.json   # paint the spec's rectangles over frames already shot, into rec/c7_tideplay_redacted
```

```json
{
  "driver": {"kind": "web", "url": "https://app.example.com/map", "ready": "window.appReady", "init_scripts": ["seed.js"],
             "local_storage": {"onboarding_done": "true"}, "idle": {"floor_ms": 4000, "cap_ms": 45000, "quiet_ms": 2500}, "settle_ms": 3000},
  "viewport": [1920, 1080], "scale": 1, "fps": 30, "format": "jpeg", "quality": 92,
  "redact": [{"replace": "e2e-test@example.com", "with": "support@example.com"}, {"forbid": "e2e-test@example.com"}],
  "takes": [
    {"slug": "t_pullback", "url": "https://app.example.com/map?zoom=14", "steps": 310, "clock": "paint", "idle_every": 10,
     "motion": {"kind": "wheel", "at": [960, 540], "dy": 860, "ease": "smooth"}},
    {"slug": "t_sheet", "steps": 240, "before": [{"click": [960, 540]}, {"wait": 6000}],
     "motion": {"kind": "wheel", "at": [960, 864], "dy": 330, "ease": "linear"}},
    {"slug": "t_tideplay", "steps": 150, "clock": "film", "redact": [{"rect": [1738, 16, 140, 26], "mode": "text", "text": "support@example.com", "size": 15}]}
  ]
}
```

Every take is stepped: a motion step, then the frame is advanced and painted, then one screenshot, so the take plays at exactly `fps` however long each step took, with no speed-up in the edit. Motions are `hold`, `wheel` (`dx`, `dy` in total, spread by `ease`: `smooth`, `sine` or `linear`), `drag` (`from`, `to`) and `js` (an expression `(i, u, d) => ...` called each step). `before` runs clicks, waits, selectors, scripts, a network `idle` or a nudge `drag` before the first frame. `init_scripts` (paths beside the takes file) seed sign-in or app state; keep credentials out of the takes file and the repository.

The clock decides what moves between frames:

- `paint` (default): the app runs on real time; each step waits two animation frames, `settle_ms` (40), and every `idle_every` steps for the network to go quiet. For motion the take drives itself (wheel, drag, scroll), where the app's own animations are not in the shot or may run at real speed.
- `film`: `filmclock.js` is installed before the app's scripts and, from the first frame, `requestAnimationFrame`, `performance.now`, `Date`, timers, CSS and Web Animations, video and audio all advance by exactly 1/fps per frame and never in between. Use it for animations the app runs on its own ticker, including Flutter web: CanvasKit draws from `requestAnimationFrame` timestamps, so its tickers step with the film. Workers, WebGL shaders that read their own time, and server-pushed state are outside the clock; check the take with `capture smooth` and a contact sheet.
- `hook`: the app exposes its own step function and the take names it (`"hook": "window.__promoStep"`, called as `await hook(i, ms)` each frame). Use it when an app keeps its own clock, for example a debug-only entry that advances Flutter's `SchedulerBinding` or a simulation by `ms`.

If none of these moves an animation, record it at real time with a high frame rate and conform it in the edit.

Redaction happens while capturing, so a test account never reaches a frame on disk. Page masks reach the main document, every open shadow root and every frame (iframes included): `selector` masks (`blur`, `fill`, `hide`) are injected as a style into each of them, `replace` swaps text in each, and `forbid` strings are looked for in text nodes, inputs, `aria-label`, `title`, `alt` and `placeholder`. A string counts as masked only when its element or an ancestor in the composed tree (across shadow hosts) matches a configured mask selector, and computed style confirms that mask took effect: a blur of at least 6 px on the matched element (`blur`), the text's element computing hidden (`hide`, `fill`), or for `fill` its text painting transparent with no shadow, no stroke and no `background-clip: text` on it or any ancestor (gradient text is transparent and fully visible). Computed style alone never makes text count as masked: hidden or transparent text that no mask selector covers still stops the take. `fill` and `hide` also add `:host(selector) *` rules inside each shadow root, and blur radii under 6 px are raised to 6. A `replace` source counts as forbidden too. The masks are applied and checked before every screenshot and checked again right after it: text that appeared in between (an async update, the next animation frame) makes the frame be shot again, up to three times, and a frame is written only when both checks are clean. A forbidden string that cannot be masked, a frame that cannot be checked, or a late string that keeps coming back stops the take and deletes its folder. `rect` masks (`fill`, `blur`, `pixelate`, or `text` to repaint a replacement string on the sampled background) are painted onto the pixels before they are written.

What DOM masking cannot see: closed shadow roots, and text drawn into a canvas, which includes every Flutter CanvasKit app, WebGL and canvas charts. For those, mask by `rect` and look at the frames (a contact sheet, or `capture redact` over a take already shot); `forbid` cannot vouch for them. `pipeline/capture/tests/test_redact.py` covers shadow roots, iframes, text that appears after masking and the closed shadow root limit (run in the window job, which has Chromium).

## The v1 pipeline

```bash
pip install playwright pillow numpy --break-system-packages   # Chromium must exist; ffmpeg on PATH
export FORMPROMO_WORKSPACE=~/promo-work        # or set "workspace" in formpromo.config.json
python3 pipeline/render/build_versions.py      # shots + music markers -> data/versions.js
python3 pipeline/render/prep.py 1              # 1080p assets (2 = 4K)
python3 pipeline/render/intro.py 1 [image]     # placeholder plate, or the real intro image
python3 pipeline/render/render.py master__graphite-run --out out/master/frames
python3 pipeline/render/encode.py master__graphite-run
```

## Paths

Every root the scripts read comes from `formpromo.config.json`. `workspace` defaults to `workspace/` in this repo (ignored by git); each root below is `{workspace}/<name>` unless you change it.

| Root | Holds |
| --- | --- |
| `src` | the asset pack (`assets/promo-assets_/`) and the music (`music/soundtracks_/`) |
| `rec` | recorded takes: `[take]/f/*.jpg`, `shot.json` |
| `audio` | track analysis, `beds/` (per-version `.wav` + `.json` markers), `edl/` |
| `film` | the render stage: `assets/`, `data/`, `out/`, `archive/`, `logs/` |
| `deliver` | final films, rushes and the shot-timing CSV (`music-beds/`) |
| `capture` | the capture stage: `survey/`, `cc/` (Claude Code configs), `term/`, `logs/` |
| `previz` | previz pages and their frames |
| `app_repo` | the checkout of the app being promoted (default `src/formvis/formvis`) |
| `app_logo` | the promoted app's logo SVG, copied into the film's assets |
| `kits` | your kits, one folder each (`kit.json`, `media/`, `builds/`) |
| `templates_user` | your own templates, one folder each |

Overrides, strongest first: `FORMPROMO_<ROOT>` for one root (for example `FORMPROMO_DELIVER`), `FORMPROMO_WORKSPACE`, and `FORMPROMO_CONFIG` for another config file. On the command line, `--workspace DIR` and `--config FILE` before the command word set the same two for one run (`./formpromo --workspace ~/promo-work render ...`, or `formpromo.bat --workspace D:\promo-work render ...` on Windows); `./formpromo doctor` prints the workspace in use and where it came from. CI runs `./formpromo paths-check` (`setup/paths_check.py`), which fails when a home or scratch path (`/home/<user>/`, `/Users/<user>/`, `C:\Users\`, `/tmp/claude*/`) is written into a script, page or data file; Markdown is not checked, and `--list` names the files it allows by name and why. The render and capture scripts also run from copies inside `film/` and `capture/`, as before; the `run_*.sh` and `record_all.sh` scripts set `FORMPROMO_REPO` for those copies, and you set it yourself when you run a copy by hand.

## Layout

| Path | What it is |
| --- | --- |
| `.claude/skills/` | `formpromo-harness` (making promos, with the capture, music, timeline and render stages of the film method) and `formpromo-skillset` (changing the code), mirrored to `.agents/skills` |
| `backend/app/agent/` | The agent stack: request guard, tokens, consent, the MCP tools, the stdio relay, client install, terminals, the Claude Code bridge, the agent folder |
| `backend/app/routers/` | Every HTTP route, one module per area: the window's API, jobs, preview, the window session, `files` (the in-window file browser, window only), agents, install, Claude Code, terminals and MCP |
| `backend/tests/` | The family test layers (F1 to F5, F9), run in CI by `.github/workflows/checks.yml` (with the panel package and the window's build) |
| `setup/` | `agents.py` (sync, install, status, policy), `mcp_stdio.py`, `doctor.py`, `lib.sh` (shared shell helpers), `boot_all`, `clean`, `build_frontend`, `freeze_backend`, `desktop_build`, `desktop_dev`, `install_desktop` (each with a `.bat` twin), `lint_text.py` (the text rules), `line_counts.py` (the Code size table), `build_packages.py`, `paths_check.py`; `./formpromo help` lists the verbs that run them |
| `.docs/` | `BRANCHING.md` and `wiki/`, which `.github/workflows/wiki.yml` publishes to the GitHub wiki |
| `docs/` | `PLUGINS.md`, the contract a panel keeps with the engine |
| `formpromo.config.json` | The workspace and every root the pipeline reads (see Paths) |
| `pipeline/config.py` | Loads the config; `python3 pipeline/config.py <root>` prints one root. Each pipeline folder has an `fpconfig.py` that imports it |
| `contracts/` | The kit, template and promo document schemas, and their rules (`contracts/README.md`) |
| `templates/builtin/` | The built-in templates, one folder each: all 76 (waves 1 to 5), catalogued in `templates/README.md` |
| `backend/app/engine/outputs/` | Realising a build: `preview` (FormPromo's own timeline), `formcut` (a real `.fc`, written by FormCut), `formvfx` (a real `.fvxproj`, written by FormVFX), `formencoder` (delivery files, encoded and verified by FormEncoder) |
| `examples/formvis-launch/` | The formvis launch films as a kit, and the expected document for the 26 s cut |
| `backend/app/engine/` | The engine, no UI: ingest, kits, templates, the resolver, staging, music |
| `backend/app/cli.py`, `./formpromo` | The command line over the engine (`formpromo.bat` on Windows) |
| `pipeline/capture/` | Playwright drivers that record the app: `drivers.py` (how a take boots: formvis, or any web app), `lib.py` (stepped 4K capture, cursor, film clock), `shots/*.py` (one per take), `stepped.py` + `filmclock.js` (stepped takes of any web app from a JSON file), `redact.py`, `smooth.py`, `run_cc.py` + `pilot_*.py` (real Claude Code agent session), `start_servers.sh`, `record_all.sh` |
| `pipeline/audio/` | Track analysis (`analyze.py`, `grid.py`, `bars.py`), bed building and splicing (`beds.py`, `conform.py`), per-version EDLs |
| `pipeline/timeline/timeline.html` | The film: one page, `seekToFrame(f)`, every scene a pure function of the frame |
| `pipeline/timeline/render.py`, `deliver.py` | `./formpromo timeline render PAGE` frame-steps any page that keeps the timeline contract (above) into frames; `./formpromo timeline deliver FRAMES OUT.mp4 --audio BED` muxes and gates them |
| `pipeline/render/` | `prep.py` (display frames, zoom-panel crops, edit plan), `intro.py` (intro plate and placeholder), `render.py` (frame stepper), `encode.py` / `encode4k.py`, `verify.py`, `sheet.py`, run scripts |
| `pipeline/previz/` | The approved previz pages and the version timeline builder |
| `plan/` | The formvis films' three plan revisions (v3 is the shot-by-shot script, and the harness's film director writes new plans in its shape), the doc-to-HTML converter |
| `data/` | `versions.js` (12 versions: shots, frames, music markers), `intro.js` (opener camera), `documents.js` (promo documents the timeline plays; empty in the repo), the shot-timing CSV |
| `assets/` | FormPromo icon sources: `formpromo_icon_macos.png` (1024 master), `formpromo_glyph.svg` (vector), and `formpromo_cursor.svg`, the white cursor with its drop shadow that every film uses for a pointer |
| `frontend/` | The window: vanilla TypeScript and Vite; the engine serves its `dist` at `/`. `oc_install` installs the packages, `boot_frontend` runs the dev server. `src/ui/i18n.ts` and `src/ui/i18n/` are the language scaffold (English only; `tables/README.md` says how to add one) |
| `src-tauri/` | The desktop shell: starts the frozen engine (by path from `Resources/engine` on macOS, as a sidecar elsewhere) on a free port, hands it a fresh launch token, opens the window, checks for updates and stops the engine on exit (`tauri.conf.json`, `tauri.macos.conf.json`, `src/main.rs`, `src/packaged.rs`) |
| `backend/formpromo_engine.py`, `setup/freeze_backend`, `setup/desktop_build` | The frozen engine entry (serve, mcp, `--selfcheck`, `--script`), its PyInstaller build, and the whole desktop build; `setup/install_desktop` checks the toolchain |
| `src-tauri/icons/` | App bundle icon set at the path Tauri reads: `32x32.png`, `64x64.png`, `128x128.png`, `128x128@2x.png`, `icon.png`, `icon.icns`, `icon.ico`, and the Windows Store tiles `Square30x30Logo.png` to `Square310x310Logo.png` and `StoreLogo.png` |

## Code size

Lines that are not blank, in files git tracks, by area (`./formpromo counts` prints this table and `--check` fails in CI when it is out of date):

| Area | Files | Lines |
| --- | ---: | ---: |
| Engine service (Python) | 69 | 8,463 |
| Interface (TypeScript) | 51 | 13,205 |
| Interface styles (CSS) | 22 | 1,882 |
| Desktop shell (Rust, Tauri) | 5 | 427 |
| FormVFX panel | 10 | 1,124 |
| Setup and CLI | 26 | 1,295 |
| Film pipeline (v1, Python and HTML) | 71 | 10,020 |
| Contracts (JSON Schema) | 4 | 15,604 |
| Total | 258 | 52,020 |

## Trademarks

FormPromo names other products only to say what it works with or exports to (Claude Code, Codex, Cursor, Chromium, FFmpeg); those names are the trademarks of their owners, and FormPromo is not affiliated with or endorsed by any of them. See `NOTICE.md`.

## License

FormPromo is licensed under the GNU General Public License v3.0 (`LICENSE`, SPDX `GPL-3.0-only`), as ComfyUI is. `NOTICE.md` lists the work it includes or depends on; `LICENSES.md` is the full ledger with versions and what ships in a build. Footage, music and stock photos belong to their owners and are not in this repo.

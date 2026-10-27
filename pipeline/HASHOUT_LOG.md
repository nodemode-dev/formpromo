# HASHOUT_LOG · pipeline · formpromo

Context for the pipeline scripts, kept here instead of in code comments. Newest first.

## v1.7.2 · the opener image, nodemode.ai, and capture on formvis 1.97.8

- The opener is `MAIN-OPENER_/own-your-process_v3.3.png` (owner, 2026-10-27), the same corridor and mural as the old picture with the sign reading "OWN YOUR CREATIVE PROCESS / STOP RENTING IT". The lit letters sit lower and wider, so `build_opener` selects the bright pixels in (2100, 1380, 2550, 760) instead of (2250, 1330, 2100, 860); the Neon off mask, the mural rectangle and the camera (`SIGN`, `MURAL`) still fit, because only the sign changed.
- The maker reads "by nodemode.ai", as formvis 1.97.8's start screen does (owner, 2026-10-27): the formvis kit's `by-maker` claim, its product `by`, the expected 26 s document and the timeline's two fallbacks.
- `lib.ARGS` sets `--window-size=1920,1080`. Headless Chromium's window is 800 by 600 whatever the viewport, and formvis 1.97.8's Full Screen Mode sizes the canvas to the window, so without it the opener filled only the top-left 800 by 600 of each frame.
- Recorded on formvis 1.97.8 with the owner's asset pack: S01-S03 (the opener, at scale 1), C1, C2, C3, C4, C8, C11, C12 and C13. C7 stopped at its motion-blur dialog (the Angle field it types into is not where 1.97.8 puts it); C5, C6, C9, C10, C14 and the agent takes were not recorded this time.
- `beds.py` builds the graphite-run beds from the owner's file as before: master 139 s, c67 with splices at 32 and 56 s, c26 with splices at 10 and 20 s, all at -14 LUFS.

## v1.4.0 · the timeline plays promo documents

- `timeline.html` looks up `window.PROMO_DOCS[v]` (from `data/documents.js`) before `window.VERSIONS[v]`. With a document, `V` is rebuilt from it (frames, bpm, markers, shots), each shot's `type` picks a builder through `SCENE_TYPES`, and the builder gets the shot as its fourth argument. With no document, nothing changes: builders get `undefined` and use their own literals.
- `slot(sh, name, fallback)` returns a slot's text or the fallback, so every builder edit is the old literal wrapped in one call; with no shot it is exactly v1.1.0. `takeOf(sh, fallback)` gives a feature card its take from the shot instead of the shot id.
- C4's retitle is data now (`params.retitle`: the text and the take event's label). The backspace runs over the current title's length, which is 5 for "Type.", as before.
- `plate-camera` picks S01's builder for `move: push` and S02's for `move: pan`. S03 counts a pan shot as an S02 when deciding whether the 26 s pull-back pans first.
- Pictures still come from prep.py's fixed names (`intro.jpg`, `trails.jpg`, `opener_window.jpg`, `wall_*.jpg`, `exp_*.jpg`, `e1.jpg`, `logo.svg`) and the takes from `data/takes.js`; a document's asset slots are not read by the timeline yet.
- Checked with stub takes: the two paths give the same `#film` DOM, veil and scene list at every 7th frame of the nine versions whose timing matches v1.1.0.

## v1.2.0 · the paths config

- Roots: `formpromo.config.json` names the workspace and nine roots (`src`, `rec`, `audio`, `film`, `deliver`, `capture`, `previz`, `app_repo`, `app_logo`). `{workspace}` expands inside each; a relative workspace resolves against the config file's folder. Overrides, strongest first: `FORMPROMO_<ROOT>` per root, `FORMPROMO_WORKSPACE`, `FORMPROMO_CONFIG` (another config file).
- `pipeline/config.py` is the loader and also a command: `python3 pipeline/config.py film` prints one root, which is how the shell scripts `cd`.
- `fpconfig.py` sits beside the scripts in `audio/`, `render/`, `capture/` and `previz/`, identical in each. It puts `pipeline/` on `sys.path` and re-exports the roots, so a script run by path (`python3 pipeline/render/prep.py`) imports `fpconfig` with no package setup.
- Why `FORMPROMO_REPO`: the render scripts run from copies inside the workspace's `film/` folder (their `ROOT` is their own folder, `render.py` loads `timeline.html` beside itself, and `data/*.js` sit beside them), and the capture scripts run from `capture/` in the same way, as in v1.x. A copied `fpconfig.py` cannot find `pipeline/` by its own location, so it reads `FORMPROMO_REPO` first. The `run_*.sh` and `record_all.sh` scripts set and export it themselves (else two folders up from the script).
- `shots/*.py` used to put `/home/claude/capture` on `sys.path` to reach `lib.py`, `lib2.py` and `docs.py`; they now add their parent folder, which is the capture folder whether they run from the repo or from the workspace copy.
- `shots/terminal.py` shortens paths in the session text it draws (`~/promo/`, `~/exports/`). The patterns are the configured roots, regex-escaped, so a workspace path with dots or plus signs still matches.
- `start_servers.sh` and `timing.py` wrote into one earlier session's scratchpad (`/tmp/claude-0/.../scratchpad`). Logs now go to `capture/logs`, timing frames to `capture/survey/timing_t*.png`.
- `prep.py` copied the promoted app's logo from `/home/claude/patchwork/...`; that file is now the `app_logo` root, so a promo for another app points `app_logo` at its own logo.
- Left as shot: `previz/previz_built.html` holds seven `/home/claude/capture/exports/...` strings. They are text inside the recorded agent session the previz plays back, not paths a script opens, so changing them would change the film.
- Default workspace: a repo-local `workspace/` (ignored by git) until the owner decides between `~/FormPromo/` and the platform data folder (plan question E).

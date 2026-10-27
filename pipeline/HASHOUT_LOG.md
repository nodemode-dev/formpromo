# HASHOUT_LOG · pipeline · formpromo

Context for the pipeline scripts, kept here instead of in code comments. Newest first.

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

# Troubleshooting

Real failure modes, taken from the CHANGELOG and the HASHOUT logs, each with its fix. Start with `./formpromo doctor`, which says what is installed and whether the engine answers.

| Symptom | Cause | Fix |
|---|---|---|
| A build stops with "claim ... has no source" | Every claim needs a source (`unsourced` in `backend/app/engine/kits.py`) | Give the claim a document, code, a measurement or a note on Info and claims, Claims |
| A build stops with "template ... needs ... in this kit" | The template needs a marker, an asset role or an info list the kit lacks | Add what it names on the Kits or Info and claims page, or pick a template with Fits the kit on |
| A template is refused with "... would show a claim without its source" | One of its slots takes a claim's words from the kit's text instead of from the claim | Template editor, Scene, that slot: choose Claim and pick the claim (inside a step that repeats for each claim, `{"claim": "item.id"}`) |
| A build stops because a cut has no bed | Each template cut needs a music bed of its length | Kits page, Music, Cut a bed for that cut |
| Export to FormCut, FormVFX or Encode and deliver says Not found | The host app is not installed where FormPromo looks | Install it through FormPortal, or point `FORMCUT_URL`, `FORMVFX_URL` or `FORMENCODER_URL` at a running engine; Preferences, Plugins, Connected Apps shows what was found |
| Render film fails on a computer without ffmpeg or Chromium | The desktop app downloads its own ffmpeg on first run and Chromium the first time Film needs it; from source you need them yourself | From source: put ffmpeg on the PATH and run `./formpromo install-desktop` for Playwright's Chromium |
| Linux AppImage stopped at start on Wayland with an EGL error (before v2.12.0) | The AppImage's own libwayland was older than the system's Mesa needs | Update; the app now restarts itself with the system's libraries. `FORMPROMO_BUNDLED_WAYLAND=1` keeps the bundled ones |
| Windows installer stopped with a cannot-write error (before v2.12.0) | An engine left running held `formpromo-engine.exe` open | Update; the installer now ends the engine first (`src-tauri/windows/hooks.nsh`) |
| Windows app opened to a blank window | An installer set the `.js` file type to text/plain in the registry | Fixed in the app; update |
| An agent program will not start on Windows | It is a `claude.cmd` or another `.cmd` launcher the app cannot read | Update to v2.10.5 or later; pass long text through standard input or a file, not the command line |
| An outside agent is told to open FormPromo to approve | The policy is Ask and no window is open | Open FormPromo, or set `./formpromo agents policy allowed` if you trust every agent on the computer |
| An outside agent's HTTP call to `/mcp` is refused with a 403 | The agent key changes at each engine start (`backend/app/agent/key_guard.py`) | Restart the agent so `./formpromo mcp` reads the new `mcp-agent.key` |
| Agent skill references drift and CI fails | Tools or templates changed without a sync | `./formpromo agents sync`, then commit |
| CI fails on the Code size table | The README table is out of date | `./formpromo counts` and commit |
| The Android build stops at the FFmpeg step | formai-binaries has no `aarch64-linux-android` archive matching `backend/app/ffmpeg_record.py` | Fixed by v2.14.1 (record names 7.1.5-3); otherwise `FORMAI_ANDROID_ALLOW_MISSING_BINARIES=1` builds without FFmpeg |
| On Android the app says "No module named 'opentelemetry'" and does not start (v2.15.1) | The web framework, FastAPI 0.142, needs that package, and the APK does not carry it. FormPromo never used it | Update to v2.16.1; from v2.16.0 FormPromo uses FastAPI 0.141.1 and has the package on no system |
| On Android the app says "library "libjpeg_chaquopy.so" not found" and does not start (v2.16.0) | The APK carried Pillow, NumPy and cffi without the native libraries they load | Update to v2.16.1. The build now stops when a library is missing (`setup/android_libraries.py`) |
| On Android the app opens on "This window has no session with the engine" (v2.16.1) | The shell percent-encoded the window's address, so the window never found its one-time key | Update to v2.17.0. From there a window without a session has a Try again button |
| `setup/android_start_check` says a package is installed but not listed | A package came along with another one, and the APK is built from `backend/requirements_android.txt` alone | List it there, or go back to the version that did not need it |
| On Android the engine does not start and the app says the key cannot be opened | The Keystore-wrapped key for `secrets.sealed` cannot be opened | By design nothing makes a new key in its place, so saved provider keys are never silently lost; the app has no in-app repair for this yet (a known gap) |
| A cancelled render left no film | It should not: the old film stays until the new one finishes | If a `<name>.partial.mp4` remains, delete it; it is never the finished film |

## Related

[[Getting-Started]] · [[Development-Workflow]] · [[Android]]

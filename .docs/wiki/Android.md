# Android

FormPromo for Android (since v2.14.0) is the desktop app's window and engine in a small Kotlin shell, built the way FormPDF's is. Chaquopy runs the engine inside the app on `127.0.0.1`, an Android WebView shows the window, and the film renders on the device. It needs Android 14 (API 34) or newer on an `arm64-v8a` device. It is **in testing**: the v2.14.0 and v2.14.1 changelogs list the APK build and the app on a device (the on-device film render, Termux, sharing and the save sheet) as not run. `android/README.md` is the fuller description; read `android/HASHOUT_LOG.md` before changing anything here.

## Layout

| Path | What lives there |
|---|---|
| `android/app/src/main/java/ai/nodemode/formpromo/MainActivity.kt` | The activity: WebView, form factor, file intake, downloads and saves |
| `android/app/src/main/java/ai/nodemode/formpromo/Engine.kt` | Starts and watches the engine under Chaquopy |
| `android/app/src/main/java/ai/nodemode/formpromo/FilmRender.kt` | The on-device film render: a second WebView the film's size, each frame piped to FFmpeg |
| `android/app/src/main/java/ai/nodemode/formpromo/Files.kt` | Copying shared files in, with size caps |
| `android/app/src/main/java/ai/nodemode/formpromo/Termux.kt`, `EngineProvider.kt`, `SecretKey.kt` | The suite's shared Termux bridge, engine provider and key wrapper, unchanged but for the package line |
| `backend/formpromo_android.py`, `backend/requirements_android.txt` | The engine's Android entry and its requirements |
| `backend/app/android_guard.py` | Every Android rule in the engine |
| `setup/build_android` | The whole build |
| `setup/android_wheels.py`, `setup/android_binaries.py`, `setup/notices_android.py` | Wheels no index publishes, FFmpeg from formai-binaries, the APK's notices |
| `frontend/src/ui/android.ts`, `frontend/src/ui/termux.ts`, `frontend/src/styles/android.css` | The window's Android form factor and Termux tab |

## How the APK is built

`setup/build_android [VERSION]` (VERSION defaults to the one in `src-tauri/tauri.conf.json`) writes release-dist/formpromo-VERSION-android-arm64.apk (the folder is made by the build). It needs Java 17 or newer, the Android SDK, Node 22, Python 3.13 as `python3.13` (Chaquopy's build Python must match the app's) and Rust with the `aarch64-linux-android` target; it installs the NDK unless `NDK_HOME` names one. Its steps:

1. Build the window.
2. Build pydantic-core and rpds-py for `aarch64-linux-android` (`setup/android_wheels.py`), because no index has them.
3. Fetch FFmpeg and ffprobe from formai-binaries' `aarch64-linux-android` release, checked against `backend/app/ffmpeg_record.py`, into `jniLibs`. If the release is missing the build stops, unless `FORMAI_ANDROID_ALLOW_MISSING_BINARIES=1`.
4. Stage the engine, templates, contracts and film page as the `formpromo_res` package, and write the APK's notices.
5. Run Gradle (Chaquopy 17.2.0 with Python 3.13, minSdk 34). The APK is signed with the family key when the `FORMAI_ANDROID_*` variables are set, else with the debug key.

The build is heavy (NDK, Rust, Gradle); on a shared build machine run it under that machine's build lock with `flock`. For releases, formcompiler's experimental android extra builds the APK.

## What works and what does not

| Works on Android | Not on Android (the app says so where you ask) |
|---|---|
| Kits, Style, Info and claims, Templates, the Template editor, Preview | The Loop export (GIF, WebM) |
| Render film: drawn on the device, encoded with FFmpeg (`h264_mediacodec` where available, else MPEG-4 Part 2) | FormCut, FormVFX and FormEncoder hand-offs and their contact sheets |
| `.fptemplate` files opened from other apps; images, video and audio shared into the current kit | Music analysis and the film seam check (they start a separate Python) |
| Providers and the Assistant | Terminal tabs, agent programs and agent setup (use Termux) |
| Agents in Termux, through the dock's Termux tab | The FormVFX panel socket |

## Saving

Every save goes through `ACTION_CREATE_DOCUMENT`: the rendered film through the shell's file saver, and every download from the window (an exported template, a finished job's file) through the WebView's download listener, which accepts only addresses on the engine's own origin. The person picks the place and name in Android's save sheet.

## Termux

The Termux tab starts Claude Code, Codex, OpenCode and Grok Build in Termux when Termux has them and allows it, or shows the two setup steps. Ollama is reached by its address.

## Gotchas

- Signed stage addresses live 31 minutes, so a render longer than that can lose media it has not fetched yet.
- Video elements may draw black in a software capture on some WebView versions; untested on a device.
- If the Keystore-wrapped key cannot be opened the engine does not start and the app says why; nothing makes a new key in its place.
- The header comment of `setup/build_android` still says the film render is not available on Android; since v2.14.0 it is (the code and `android/README.md` are current).

## Related

[[Manual-Android]] · [[Architecture]] · [[Outputs-and-Films]] · [[Releasing]]

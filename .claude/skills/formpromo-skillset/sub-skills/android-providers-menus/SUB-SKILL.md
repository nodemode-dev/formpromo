---
name: android-providers-menus
description: Changing FormPromo for Android, the language model providers and the Assistant, the agent dock's programs and Termux, or the titlebar and menus.
---

# Android, providers, the dock and menus

## Android (contract C5)

- Shell: `android/` (Kotlin, `ai.nodemode.formpromo`), built by `setup/build_android [VERSION]` into `release-dist/formpromo-VERSION-android-arm64.apk`. Read `android/HASHOUT_LOG.md` first.
- Engine: `backend/formpromo_android.py` starts the same FastAPI app under Chaquopy; `claim()` gives each WebView a one-time claim code. `backend/app/android_guard.py` holds every Android rule: `program()` finds FFmpeg in the native library folder, `output_refusal()` and `helper_refusal()` give the plain sentence for what cannot run there.
- The film renders on the device: Outputs, Render film stages the film through `/api/preview` and calls the shell's `renderFilm` (`frontend/src/ui/device-film.ts`, `android/.../FilmRender.kt`), which seeks each frame in a second WebView and pipes it to FFmpeg. Never turn a core feature off on Android; run it in the window when a dependency has no Android build.
- Not on Android: the Loop export, FormCut, FormVFX and FormEncoder hand-offs, music analysis, terminals and agent setup. Each says so in the app's words.
- Shared files: `.fptemplate` imports, media joins the current kit (`frontend/src/ui/android.ts`).
- Saving: `saveFromLink` asks `POST /api/android/outbox/made` for a path, then `FormpromoAndroid.save(token, path, name, mime)`, which answers the final name or an empty text; `saveFolder(token, path)` answers `{files, of, name}`. Say Saved only after the answer, with the name it gives; say nothing on an empty one.
- Settings survive a restart through `formpromo_android.window_script()` and `backend/app/window_store.py`. The shell sends `form-resume` when the app returns; `frontend/src/engine/client.ts` then checks its socket with a ping the engine answers.
- Packages: the APK carries only what `backend/requirements_android.txt` lists. After any change to a requirements file run `setup/android_start_check` with a Python that has only those packages, and `setup/no_telemetry.py`. No telemetry package may ship on any system.
- Shared files copied unchanged but for the package line: `Termux.kt`, `EngineProvider.kt`, `SecretKey.kt`; `backend/app/form_secrets.py` byte for byte.
- Form factor: `window.__FORM_PLATFORM__` is read in `frontend/index.html` before the first paint; `frontend/src/styles/android.css` and `handheld.css` hold the tablet and phone variants. A popup closes on resize through `onResize` (`frontend/src/ui/typing.ts`), so the on-screen keyboard does not close it. The full menu row shows on every form factor.

## Providers and the Assistant (contract C2)

- `backend/app/providers.py` (presets, the OpenCode endpoint per model, keys through `form_secrets`), `backend/app/routers/assistant.py` (window only). Settings live in the engine's `settings.json`, keys never.
- Window: Preferences, Providers (`frontend/src/ui/providers-prefs.ts`); the Assistant is a dock tab (`frontend/src/ui/assistant.ts`) that runs the window's own command list. Off by default.

## Agent dock (contract C3)

- Programs beyond the family finder are registered at run time in `backend/app/agent/agent_extra.py` (OpenCode, Ollama, the Grok Build title); `agent_lookup.py` and `frontend/src/dock/` stay the family's hash-locked copies.
- On Android the dock shows the Termux tab (`frontend/src/ui/termux.ts`) and the Assistant.

## Titlebar and menus (contract C4)

- One command list: `frontend/src/ui/shell.ts` (`Commands`). Linux and Windows draw the titlebar (`frontend/src/ui/titlebar.ts`, `src-tauri/src/titlebar.rs`); Linux can use the desktop's titlebar, read before the window is built. macOS gets the global menu bar only (`frontend/src/ui/native-menu.ts`); no menu bar is drawn in a Mac window, ever.

# Desktop

## Build it

```bash
./build_app             # macOS and Linux; build_app.bat on Windows
```

`build_app` checks the tools (Python 3.11, Node 20.19, Rust, and on Linux the WebKit build packages), installs the engine and the window, freezes the engine, runs `tauri build` and installs or packs the result: FormPromo in Applications on macOS, a .deb on Linux. Every step goes to `build_app.log`.

Step by step:

```bash
./formpromo install-desktop          # once: Rust, the Tauri CLI, PyInstaller
./formpromo build-window             # frontend/dist
./formpromo freeze                   # the frozen engine: src-tauri/engine on macOS, src-tauri/binaries elsewhere
./formpromo desktop build            # tauri build; bundles in src-tauri/target/**/bundle
./formpromo desktop dev              # the shell against a dev engine
```

## The engine inside the app

On macOS the engine is frozen as one folder and shipped as Resources/engine inside the app (`src-tauri/tauri.macos.conf.json`); the shell starts it by path (`src-tauri/src/packaged.rs`), so a launch does not unpack the engine to a temporary folder first, which the sister apps measured at about a third of the one-file start time. With `APPLE_SIGNING_IDENTITY` set, PyInstaller signs every binary in the folder with the app's entitlements. On Windows the engine is one folder too (`formpromo-engine.exe` with `formpromo-engine-files` beside it, `src-tauri/tauri.windows.conf.json`), so a start does not unpack it. On Linux it is one file, bundled as the Tauri sidecar.

## Menus

On macOS the menus are native and live only in the menu bar at the top of the screen, built (`frontend/src/ui/native-menu.ts`) from the same command list the window's own menu bar uses (`frontend/src/ui/commands.ts`, filled in `frontend/src/ui/shell.ts`). On Windows and Linux FormPromo draws its own titlebar (`frontend/src/ui/titlebar.ts`): the icon, File, Edit, View, Window and Help, the centred title, and minimise, maximise and close. On Linux, Preferences, Interface, Use the desktop's titlebar gives the window back to the desktop and puts the menus in a row under it; the setting is read when the window is built. Both forms show the same items and shortcuts. The drawn menus work from the keyboard: Alt or F10 goes to the menu bar, Alt with a menu's first letter opens it, the arrows move, a letter jumps to an item, Enter runs it and Esc goes back (`frontend/src/ui/menubar-keys.ts`, `popup.ts`).

## Linux specifics

- The AppImage adds FormPromo to the applications menu on first start (`src-tauri/src/desktop_entry.rs`), says so once with a Remove button, and Preferences, General has Add to the applications menu (AppImage) to turn it off.
- On Wayland the AppImage restarts itself once with the system's Wayland libraries (`src-tauri/src/system_wayland.rs`); `FORMPROMO_BUNDLED_WAYLAND=1` keeps its own copies.
- The interface size is kept by the shell in ui-scale.json in the app's config folder (`src-tauri/src/ui_scale.rs`) and applied before the first paint.

## Windows specifics

The engine settles its cache folders and the slow Windows lookups before it imports anything (`backend/engine_start.py`), and the shell waits 90 seconds for it (`src-tauri/src/engine_start.rs`). If it does not start, a dialog shows its last lines and the path of `logs/formpromo-engine.log` in the data folder.

The installer hook `src-tauri/windows/hooks.nsh` ends a running `formpromo-engine.exe` before it replaces or removes files.

## Updates

The shell checks the `formpromo-updates` feed in nodemode-dev/formcompiler at start and offers a newer version in a dialog. The check stays off until `plugins.updater.pubkey` in `src-tauri/tauri.conf.json` holds the release signing key and `bundle.createUpdaterArtifacts` is on; an empty key means no check is made.

## Preferences

Edit, Preferences has six sections (`frontend/src/ui/preferences.ts`): General, Interface, Workspace, Outputs, Plugins and Providers. [[Manual-Preferences-and-Shortcuts]] lists every setting. The window keeps its own settings in its storage as `formpromo.prefs`; provider settings live with the engine in `settings.json` in the data folder, and keys in the key store (`backend/app/form_secrets.py`). Reset All Preferences puts the window's settings back as FormPromo comes, keeping kits, templates and the engine's agent approvals.

Related: [[Architecture]] · [[Releasing]] · [[Troubleshooting]]

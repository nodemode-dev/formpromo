# Getting Started

## Download the app

Most people should take a built app. formcompiler builds and releases every FormPromo version; this repository holds only the source.

| Platform | Where |
|---|---|
| macOS, Windows, Linux | The download links in the README (`https://formai.tools/get/formpromo/<platform>`) or the releases page of nodemode-dev/formpromo |
| Android | The APK `formpromo-<version>-android-arm64.apk` from the release, when the release carries one. It needs Android 14 or later on an arm64 device. The Android app is in testing; see [[Android]] and [[Manual-Android]] |

## Requirements for running from source

Python 3.11 or newer, Node 20.19 or newer, and ffmpeg on the PATH. The film render also uses Chromium from Playwright, which `./formpromo install-desktop` adds. `./formpromo doctor` reports what is missing.

## Install and run

```bash
./formpromo_oc_install && ./formpromo
```

The first command makes the engine's virtual environment, backend/venv, with the engine's packages and installs the window's. The second builds `frontend/dist` when it is missing (Node 20.19 or newer), starts an engine on a free port with a fresh launch token and opens the window. Closing the window stops the engine. On Windows use `formpromo_oc_install.bat` and `formpromo.bat`.

`./formpromo help` lists every verb. `./formpromo doctor` says what is installed and whether the engine answers.

## Set the workspace

Footage, music and renders live in the workspace, never in the repository. Set `workspace` in `formpromo.config.json`, or `FORMPROMO_WORKSPACE`, before making anything.

## A first promo

```bash
./formpromo kit new my-app --product "My App"
./formpromo kit add my-app shots/*.png --licence "Owner's capture" --role backdrop
./formpromo kit check my-app
./formpromo template list
./formpromo export film --kit my-app --template feature-spotlight --cut s30 --out ~/Promos/spotlight.mp4
```

The same steps are in the window: Home has New kit and the recent kits, the Kits panel fills a kit, the Templates panel picks one, and Preview plays the promo before you export it.

## Development

```bash
./formpromo boot     # the engine and the Vite dev server together
./formpromo clean    # remove build output (--all also removes the venv and node_modules)
./formpromo counts   # the README's Code size table
./formpromo test     # interface and engine tests (test window for the window smoke)
```

`./formpromo dev` runs the engine on port 8350 (`FORMPROMO_PORT`) with Vite on 5350. `./formpromo backend` and `./formpromo frontend` start one side alone.

## Per system

| System | Install | Run | Desktop build |
|---|---|---|---|
| macOS | `./formpromo_oc_install` | `./formpromo` | `./build_app` |
| Linux | `./formpromo_oc_install` | `./formpromo` | `./build_app` (needs the WebKitGTK build packages) |
| Windows | `formpromo_oc_install.bat` | `formpromo.bat` | `build_app.bat` |

The desktop build steps one by one are on [[Desktop]]. The Android APK is built with `setup/build_android` on Linux or macOS; see [[Android]].

Next: [[Architecture]], or [[User-Manual]] to learn the window.

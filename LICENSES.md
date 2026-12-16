# Licences · formpromo

FormPromo's own code is GPL-3.0-only (`LICENSE`; the short form is `NOTICE.md`). This ledger lists every dependency, program and data file FormPromo uses, what it is used for, and whether it ships in a distributed build. A row is added before the thing is used.

## Python packages (backend)

| Package | Version | Licence | Used for | Ships |
| --- | --- | --- | --- | --- |
| jsonschema | 4.26.0 | MIT | validating kits, templates and documents | yes |
| attrs | 26.1.0 | MIT | jsonschema dependency | yes |
| jsonschema-specifications | 2025.9.1 | MIT | jsonschema dependency | yes |
| referencing | 0.37.0 | MIT | jsonschema dependency | yes |
| rpds-py | 2026.9.1 | MIT | jsonschema dependency | yes |
| pillow | 12.3.0 | MIT-CMU | image sizes and thumbnails on ingest | yes |
| fastapi | 0.142.3 | MIT | the engine service | yes |
| starlette | 1.10.0 | BSD-3-Clause | fastapi dependency, the request guard | yes |
| pydantic, pydantic-core | 2.14.4, 2.50.5 | MIT | fastapi dependency | yes |
| annotated-doc, annotated-types, typing-inspection | 0.0.7, 0.8.0, 0.4.5 | MIT | fastapi dependencies | yes |
| typing-extensions | 4.16.0 | PSF-2.0 | fastapi dependency | yes |
| anyio | 4.16.0 | MIT | starlette dependency | yes |
| idna | 3.22 | BSD-3-Clause | anyio dependency | yes |
| opentelemetry-api | 1.46.1 | Apache-2.0 | fastapi dependency | yes |
| uvicorn | 0.54.0 | BSD-3-Clause | serves the engine | yes |
| h11, httptools, uvloop, watchfiles | 0.16.0, 0.9.0, 0.24.0, 1.3.0 | MIT | uvicorn[standard] | yes |
| websockets | 17.4 | BSD-3-Clause | uvicorn[standard], the window and live sockets | yes |
| python-dotenv | 1.2.4 | BSD-3-Clause | uvicorn[standard] | yes |
| PyYAML | 6.0.5 | MIT | uvicorn[standard] | yes |
| click | 8.5.1 | BSD-3-Clause | uvicorn dependency | yes |
| python-multipart | 0.0.32 | Apache-2.0 | uploads | yes |
| pywinpty | 3.0.5 | MIT | terminals on Windows only (`sys_platform == "win32"`) | yes, Windows builds |
| keyring | 25.7.0 | MIT | provider keys in the system keychain | yes |
| jaraco.classes, jaraco.context, jaraco.functools, more-itertools | 3.4.0, 6.1.2, 4.6.0, 11.2.1 | MIT | keyring dependencies | yes |
| SecretStorage, jeepney | 3.5.0, 0.9.0 | BSD-3-Clause, MIT | keyring on Linux | yes, Linux builds |
| cryptography | 48.0.1 (42.0.8 on Android) | Apache-2.0 OR BSD-3-Clause | the AES-GCM key file when there is no keychain, and on Android | yes |
| cffi, pycparser | 2.1.1, 3.12 (1.17.1, 2.22 on Android) | MIT, BSD-3-Clause | cryptography dependencies | yes |
| wsproto | 1.2.0 | MIT | the engine's websockets on Android (`requirements_android.txt`) | yes, the Android app |
| pytest | 9.1.1 | MIT | the family test layers (`requirements-test.txt`) | no, development only |
| httpx | 0.28.1 | BSD-3-Clause | the test client for the family test layers | no, development only |
| numpy | 2.5.4 | BSD-3-Clause AND 0BSD AND MIT AND Zlib AND CC0-1.0 | the film renderer's frames and sound, and the film staging's detail maps of takes (`requirements.txt`, so also inside the frozen engine) | yes, the desktop engine |
| playwright (Python package and its Node driver) | 1.64.1 | Apache-2.0; the driver carries Node.js (MIT, with the licences of the libraries Node.js includes) and playwright-core's bundled packages, each with its own licence file | the film renderer inside the frozen engine; the browser itself (Chromium) is never bundled | yes, the desktop engine |
| greenlet | 3.5.6 | MIT AND PSF-2.0 | playwright dependency | yes, the desktop engine |
| pyee | 14.0.0 | MIT | playwright dependency | yes, the desktop engine |
| pyinstaller | 6.22.3 | GPL-2.0-or-later with the PyInstaller bootloader exception, which allows building and distributing non-free and commercial programs | freezing the engine into the desktop sidecar (`setup/freeze_backend`) | no, development only; the frozen engine is not a derivative work under the exception |
| pyinstaller-hooks-contrib | 2026.9 | Apache-2.0 and GPL-2.0 (per file, as its own classifiers say) | the hooks PyInstaller uses | no, development only |
| altgraph | 0.17.5 | MIT | PyInstaller dependency | no, development only |

The licences above are read from each installed package's own metadata (`pip show` in `backend/venv`, as `./formpromo install` made it, checked again on 2026-11-29).

This ledger is the human list. The full licence texts (copyright lines, conditions and disclaimers) of everything a distributed build contains, from the Python packages, the window's JavaScript packages, every Rust crate in `src-tauri/Cargo.lock`, the licence files of the agent skills frozen into the engine, the film renderer's data and the programs the engine downloads, are in `THIRD-PARTY-NOTICES.txt`. `./formpromo notices` writes it and `./formpromo notices --check` (in CI) fails when it no longer covers what ships. It ships in every installer beside this file and inside the frozen engine, which shows it under Preferences, General, About.

## The Android app (`android/`)

| Component | Version | Licence | Used for | Ships |
| --- | --- | --- | --- | --- |
| Chaquopy and CPython | 17.2.0, 3.13 | MIT, PSF-2.0 | running the engine inside the app | yes, the Android app |
| AndroidX AppCompat, Activity, WebKit | 1.7.1, 1.10.1, 1.14.0 | Apache-2.0 | the app's shell and its WebView | yes, the Android app |
| Kotlin standard library | 2.2.21 | Apache-2.0 | the app's shell | yes, the Android app |
| NumPy, Pillow | 1.26.2, 11.0.0 | BSD-3-Clause, MIT-CMU | the engine on Android, from Chaquopy's repository | yes, the Android app |
| FFmpeg and ffprobe (`aarch64-linux-android`, nodemode-dev/formai-binaries) | the release `backend/app/ffmpeg_record.py` names | LGPL-2.1-or-later, separate programs with their shared libraries | probing, thumbnails, bed fitting and encoding the film on the device | yes, the Android app, once formai-binaries publishes the Android build |

`setup/notices_android.py` writes the APK's own `THIRD-PARTY-NOTICES.txt` with these and every Python package installed for Android, at each `setup/build_android`.

## Frontend packages (the window, `frontend/`)

| Package | Version | Licence | Used for | Ships |
| --- | --- | --- | --- | --- |
| @fontsource/inter | 5.3.0 | OFL-1.1 | the interface typeface, self-hosted | yes |
| @fontsource/jetbrains-mono | 5.3.0 | OFL-1.1 | the monospace typeface, self-hosted | yes |
| @tauri-apps/api | 2.12.1 | Apache-2.0 OR MIT | talking to the desktop shell | yes |
| @tauri-apps/plugin-dialog | 2.8.1 | MIT OR Apache-2.0 | the native file picker | yes |
| @xterm/xterm | 6.0.0 | MIT | the terminal view | yes |
| @xterm/addon-fit | 0.11.0 | MIT | fitting the terminal to its box | yes |
| typescript | 7.0.2 | Apache-2.0 | type checking | no, development only |
| vite | 8.3.5 | MIT | dev server and bundler | no, development only |
| vitest | 5.0.5 | MIT | the interface tests (`frontend/tests/unit`) | no, development only |
| happy-dom | 21.0.4 | MIT | the document the interface tests run in | no, development only |
| @tauri-apps/cli | 2.12.1 | Apache-2.0 OR MIT | building the desktop app | no, development only |

The licences above are read from each installed package's own `package.json` (`npm install` in `frontend/`, 2026-10-27).

## Rust crates (the desktop shell, `src-tauri/`)

| Crate | Licence | Used for | Ships |
| --- | --- | --- | --- |
| tauri, tauri-build | Apache-2.0 OR MIT | the desktop shell | yes |
| tauri-plugin-shell, tauri-plugin-dialog | Apache-2.0 OR MIT | starting the engine sidecar, native file dialogs | yes |
| regex, serde_json | MIT OR Apache-2.0 | reading the engine's announce line and health reply | yes |
| rand | MIT OR Apache-2.0 | the launch token | yes |
| objc2, objc2-app-kit, objc2-foundation | MIT | the macOS title bar inset (macOS builds only) | yes, macOS builds |

Licences are as each crate declares them; the full set with versions is in `src-tauri/Cargo.lock`, and each crate's licence files are in `THIRD-PARTY-NOTICES.txt` (a crate that publishes none takes the upstream texts kept in `licenses/crate/<name>-<version>/`, or the SPDX text with its holders filled in where none exists upstream, and its notice names that source; each folder's `SOURCE.txt` records the files, repository and ref).

## Pipeline tools (not part of a distributed build)

| Tool | Licence | Used for |
| --- | --- | --- |
| Playwright with Chromium | Apache-2.0 (Playwright), BSD-style (Chromium) | recording takes, rendering the preview frames, and the film output's frames; the desktop engine downloads Chromium through Playwright's bundled driver the first time the Film output finds none, never bundled |
| numpy | BSD-3-Clause | the film output's motion blur, synthesised sound design and the audiogram's spectrum |
| librosa 1.0.0 | ISC | music analysis (`pipeline/audio/analyze.py`, `./formpromo music analyze`) |
| soundfile 0.14.0 | BSD-3-Clause | reading and writing beds for analysis |
| pyloudnorm 0.2.0 | MIT | loudness of beds |
| matplotlib 3.11.2 | Matplotlib licence (PSF-based, BSD-compatible) | the analysis plots |
| Markdown 3.11 | BSD-3-Clause | `plan/doc2html.py`, the plan's HTML copies |
| FFmpeg 7.1.5, ffprobe | LGPL-2.1-or-later for the downloaded build; an installed one keeps its own licence | probing and encoding; always run as a separate program, never bundled: an installed one is used as before, and when none is found the engine downloads the LGPL build from the nodemode-dev/formcut-binaries release on first run and checks every file's SHA-256 against `backend/app/ffmpeg_record.py` |
| WebKitGTK, GTK, libsoup and the GStreamer plugins (Linux AppImage only) | LGPL-2.1-or-later | the AppImage carries them unmodified from the build machine's Ubuntu packages, dynamically linked; the deb and rpm use the system's own. The LGPL 2.1 text ships in every package as `licenses/LGPL-2.1.txt`; source is on the upstream release pages and in Ubuntu's source packages |

## Data in the tree

| Data | Licence | Used for |
| --- | --- | --- |
| `pipeline/film/world.js`, a 180 by 84 dot mask of the land, rasterised from Natural Earth's 1:110m land polygons (`ne_110m_land`, nvkelso/natural-earth-vector) | Public domain ("All versions of Natural Earth raster + vector map data found on this website are in the public domain", naturalearthdata.com terms of use); credit optional: Made with Natural Earth | the map scene |
| `.claude/skills/intro-ai-skillset` (and its `.agents/skills` mirror), the owner's intro and logo-animation skill; credits in its `CREDITS.md` | GPL-3.0-only (its own frontmatter) for the owner's work. The icon frames (`icon-source-frames/`, `icon-source-frames-white.svg`) and the two icon sequences (`icon-open_final.html`, `icon-close_final.html`) were the owner's proprietary work, Copyright 2026 NodeAgentc, Inc., all rights reserved, never licensed under GPL-3.0-only or this repository's licence, and were removed on 2026-11-28 with the lottie-web player inlined in them; no right is granted in copies obtained earlier (see `reference/own-work/PROPRIETARY.md`). The reference samples that had no recorded source or licence were removed in v2.10.3 | agent guidance for stings, intros and render QA; not part of a distributed build |
| `.claude/skills/ui-ux-icons-skills` (and its mirror), the owner's theme and icon skill, with the IcoLab and themeanizor working repos and eleven icon sets as gzipped data (`assets/repos/icolab/public/data/set-[prefix].json.gz`, 36,769 icons) | the skill's code as the owner's, GPL-3.0-only; each icon set under its own licence, as the rows below say; credits, licence texts and the trademark note in the pack's `CREDITS.md`, the set ledger in `assets/repos/icolab/LICENSES.md` | agent guidance and an icon library for the window's inline icons; the window ships no icon package, only the icons copied into `frontend/src/ui/icons.ts` |
| Solar Icon Set by 480 Design, https://github.com/480-Design/Solar-Icon-Set (through `@iconify-json/solar`), 7,410 icons in `set-solar.json.gz`. Redistributed modified: converted to `currentColor` SVG bodies and repackaged into IcoLab's gzipped JSON with names, styles and categories added; no path redrawn | CC BY 4.0, https://creativecommons.org/licenses/by/4.0/; credit: "Solar Icon Set" by 480 Design, licensed under CC BY 4.0 | icon library data |
| Lucide (https://github.com/lucide-icons/lucide, Copyright (c) 2026 Lucide Icons and Contributors; Feather portions Copyright (c) 2013-present Cole Bemis), 2,023 icons, modified the same way | ISC; the Feather portions MIT | icon library data |
| Tabler Icons (https://github.com/tabler/tabler-icons, Copyright (c) 2020-2026 Paweł Kuna), Phosphor (https://github.com/phosphor-icons/core, Copyright (c) 2023 Phosphor Icons), Bootstrap Icons (https://github.com/twbs/icons, Copyright (c) 2019-2024 The Bootstrap Authors), Heroicons (https://github.com/tailwindlabs/heroicons, Copyright (c) Tailwind Labs, Inc.), Iconoir (https://github.com/iconoir-icons/iconoir, Copyright (c) 2021 Luca Burgio), Boxicons (https://github.com/box-icons/boxicons-core, Copyright (c) 2026 Boxicons), Myna UI Icons (https://github.com/praveenjuge/mynaui-icons, Copyright (c) Praveen Juge), modified the same way | MIT | icon library data |
| LobeHub AI icons (https://github.com/lobehub/lobe-icons, through `@lobehub/icons-static-svg`, Copyright (c) 2023 LobeHub), 903 company and product logos, modified the same way | MIT for the SVG files. Each logo, and every brand logo in the other sets and in the Customized set, is a trademark of its owner, included only to identify that owner's service; the icon licences do not license the marks | icon library data |
| Customized set (`set-customized.json.gz`, 139 icons), marked "Your project": 138 icons with the same path data as LobeHub icons and one (`link`) with the same path data as Lucide's; the 289 icons that matched no credited set were removed, as was the Remix Icon set, whose bundled copy carried icons released under the Remix Icon License v1.0 (see the pack's `CREDITS.md`) | MIT, Copyright (c) 2023 LobeHub (138 icons); ISC, Copyright (c) 2026 Lucide Icons and Contributors (`link`) | icon library data |
| `.claude/skills/form-motiongraphic` (and its mirror), the owner's motion-director pack tailored for FormPromo: 27 sub-skills pulled from the five MIT repositories below and routed to the standalone skills above for the intro and ui-ux material. Attribution is in the skill's `NOTICE` and the root `SKILL.md`; each repository's `LICENSE` ships beside its sub-skill | MIT, as each row below says | agent guidance on motion recipes; not part of a distributed build |
| lottiefiles/motion-design-skill, https://github.com/lottiefiles/motion-design-skill, commit `f9a8a041b851` (`sub-skills/lottie-motion-design`) | MIT, Copyright (c) 2025 LottieFiles | UI motion principles |
| howseen-ai/claude-motion-design, https://github.com/howseen-ai/claude-motion-design, commit `3d90d349ef3f` (`sub-skills/howseen-motion-design`) | MIT, Copyright (c) 2026 Howseen AI (Raphaël Aubry) | the code-only film pipeline recipe |
| Barty-Bart/motion-graphics, https://github.com/Barty-Bart/motion-graphics, commit `3d83d987d658` (`barty-motion-graphics`, `explainer-*`, `motion-broll`, `object-separation`, `sound-effects`) | MIT, Copyright (c) 2026 Bart | product video, B-roll and sound-pass recipes |
| charlie947/motion-graphics-skills, https://github.com/charlie947/motion-graphics-skills, commit `229022ebca76` (`charlie-motion-graphics` and 15 more) | MIT, Copyright (c) 2026 Charlie Hills | social motion recipes and briefs |
| haidrrrry/claude-remotion-skill, https://github.com/haidrrrry/claude-remotion-skill, commit `1dcbe5e3fc6c` (`remotion-motion-graphics`) | MIT, Copyright (c) 2025 haidrrrry | the Remotion recipe, an outside path |
| Royalty-free media kept inside `.claude/skills/form-motiongraphic` by the owner's allowance, an exception to the tree's no-media rule: `sub-skills/sound-effects/sfx/sfx-bank.ogg` (109 sounds, CC0 1.0: Kenney and Freesound uploaders, credited in `sfx/manifest.json`); `sub-skills/motion-broll/engine/fonts` (Geist and Geist Mono, SIL Open Font License 1.1, Copyright (c) 2023 Vercel, in collaboration with basement.studio); the upstream demo clips (`.mp4`) and README art (`.webp`) of the four repositories above (MIT, with their copyright lines) | CC0 1.0, OFL-1.1 and MIT as stated | sounds, fonts and examples the sub-skills read; none is FormPromo output |
| Ideas and three figures from the owner's `form-motiongraphic` pack (its render gate and motion defaults, from the intro-ai-skillset source, GPL-3.0-only per its frontmatter, and the MIT sources its `provenance/source-map.md` lists): the blank-frame and ending checks of `check_film`, the motion energy bands per brand register, the 800 ms hold and the 40 to 120 ms stagger band the lint reads. No text or code was copied; the pack's MIT notices stay in the pack | GPL-3.0-only and MIT as above | the film checks and the lint thresholds |
| Lucide icon glyph bodies (24 outline paths, drawn with `currentColor`), copied from the icon library data of `.claude/skills/ui-ux-icons-skills` into the `GLYPHS` table of `pipeline/film/film.html` for the icon-showcase template's example icons. Lucide (https://lucide.dev), Copyright (c) for Lucide Contributors, with portions after Feather, Copyright (c) 2013-2022 Cole Bemis (MIT) | ISC (Lucide), MIT (the Feather portions) | the film renderer's stand-in icons when a kit holds no icon assets; ships in `pipeline/film/film.html` |

## Fonts named by kits

| Font | Licence |
| --- | --- |
| Inter | SIL Open Font License 1.1 |
| JetBrains Mono | SIL Open Font License 1.1 |

Footage, music, stock photos and recordings in a kit belong to their owners; each asset records its own licence and credit in the kit.

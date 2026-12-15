# formpromo notices

FormPromo's own code is licensed under the GNU General Public License v3.0 only, GPL-3.0-only (`LICENSE`). It includes or depends on the following work.

| Component | Use | License |
| --- | --- | --- |
| FastAPI, Starlette, Pydantic, pydantic-core, annotated-doc, annotated-types, typing-inspection, anyio | the engine service and its request guard in `backend/app` | MIT, BSD-3-Clause |
| Uvicorn, h11, httptools, uvloop, watchfiles, websockets, python-dotenv, PyYAML, click | serving the engine, the window and live sockets | BSD-3-Clause, MIT |
| typing-extensions | FastAPI dependency | PSF-2.0 |
| idna | anyio dependency | BSD-3-Clause |
| opentelemetry-api | FastAPI dependency | Apache-2.0 |
| python-multipart | kit uploads | Apache-2.0 |
| jsonschema, jsonschema-specifications, referencing, rpds-py, attrs | validating kits, templates and promo documents against `contracts/` | MIT |
| Pillow | image sizes, thumbnails, frame redaction and review sheets | MIT-CMU |
| NumPy | the film renderer's frames and sound, bed fitting and smoothness checks | BSD-3-Clause AND 0BSD AND MIT AND Zlib AND CC0-1.0 |
| Playwright (Python package and its Node driver) | the film renderer, timeline rendering and stepped capture; Chromium is never bundled: the desktop engine downloads Playwright's Chromium build (BSD-style licence) into the per-person ms-playwright cache the first time the Film output finds none | Apache-2.0 |
| pywinpty (Windows builds only) | terminals on Windows | MIT |
| keyring, jaraco.classes, jaraco.context, jaraco.functools, more-itertools; SecretStorage and jeepney on Linux | provider keys in the system keychain | MIT |
| cryptography, cffi, pycparser | the AES-GCM key file when a computer has no keychain, and on Android | Apache-2.0 OR BSD-3-Clause, MIT, BSD-3-Clause |
| Android app only: Chaquopy 17.2.0 and the CPython 3.13 it embeds (with OpenSSL, SQLite, bzip2, xz and libffi), AndroidX AppCompat, Activity and WebKit, the Kotlin standard library | running the engine and showing the window on Android (`android/`) | MIT; PSF-2.0; Apache-2.0, blessing, bzip2-1.0.6, 0BSD, MIT; Apache-2.0; Apache-2.0 |
| Android app only: NumPy 1.26.2 and Pillow 11.0.0 from Chaquopy's repository; pydantic-core and rpds-py built for Android from their sources | the engine on Android | BSD-3-Clause; MIT-CMU; MIT; MIT |
| Android app only: FFmpeg and ffprobe for `aarch64-linux-android` from nodemode-dev/formai-binaries, shipped as separate programs in the APK's native library folder with FFmpeg's shared libraries, checked against `backend/app/ffmpeg_record.py`; its written offer of source is in the APK's notices | probing media, thumbnails, bed fitting and encoding the film on the device | LGPL-2.1-or-later |
| Tauri, tauri-build, tauri-plugin-shell, tauri-plugin-dialog, @tauri-apps/api, @tauri-apps/plugin-dialog | the desktop shell, the engine sidecar and native file dialogs in `src-tauri` and `frontend` | Apache-2.0 OR MIT |
| regex, serde_json, rand | the shell's announce-line parsing, health reply and launch token | MIT OR Apache-2.0 |
| objc2, objc2-app-kit, objc2-foundation (macOS builds only) | the macOS title bar inset | MIT |
| xterm.js (`@xterm/xterm`, `@xterm/addon-fit`) | the agent terminal in the window | MIT |
| Inter and JetBrains Mono (`@fontsource`) | interface fonts, self-hosted | SIL Open Font License 1.1 |
| Natural Earth 1:110m land polygons, rasterised to a dot mask (`pipeline/film/world.js`) | the film renderer's world map | Public domain |
| Lucide icon glyph bodies, with portions after Feather (`pipeline/film/film.html`) | stand-in icons when a kit holds none | ISC, MIT |
| intro-ai-skillset and ui-ux-icons-skills (`.claude/skills`, mirrored in `.agents/skills`), the owner's skills; credits and notices in each pack's `CREDITS.md` | agent guidance and an icon library; not part of a distributed build | GPL-3.0-only for the owner's work; the bundled third-party material as the rows below say |
| Solar Icon Set by 480 Design (https://github.com/480-Design/Solar-Icon-Set), 7,410 icons in `ui-ux-icons-skills/assets/repos/icolab/public/data/set-solar.json.gz`, redistributed modified (converted to `currentColor` SVG bodies and repackaged as gzipped JSON with names, styles and categories) | icon library data | CC BY 4.0, https://creativecommons.org/licenses/by/4.0/ |
| Lucide (Lucide Icons and Contributors; Feather portions Cole Bemis), Tabler Icons (Paweł Kuna), Phosphor (Phosphor Icons), Bootstrap Icons (The Bootstrap Authors), Heroicons (Tailwind Labs), Iconoir (Luca Burgio), Boxicons, Myna UI Icons (Praveen Juge), redistributed modified the same way in `ui-ux-icons-skills` | icon library data | ISC (Lucide), MIT (the rest and the Feather portions) |
| LobeHub AI icons (lobehub/lobe-icons, Copyright (c) 2023 LobeHub), 903 company and product logos in `ui-ux-icons-skills`, and the 139 icons of its Customized set (138 of those LobeHub logos under MIT, and Lucide's `link` under ISC) | icon library data | MIT for the SVG files; each logo is a trademark of its owner, included only to identify that owner's service and not licensed by the icon licence; the same holds for the brand logos in the other sets |
| form-motiongraphic (`.claude/skills`), from lottiefiles/motion-design-skill, howseen-ai/claude-motion-design, Barty-Bart/motion-graphics, charlie947/motion-graphics-skills and haidrrrry/claude-remotion-skill | agent motion recipes; attribution in its `NOTICE`; not part of a distributed build | MIT |
| CC0 sound bank (Kenney and Freesound uploaders) and Geist fonts inside form-motiongraphic | sounds and fonts the sub-skills read; Mixkit sounds are only ever downloaded at run time into a user's project, never committed | CC0-1.0, SIL Open Font License 1.1 |
| FFmpeg 7.1.5 and ffprobe (not bundled: an installed one is used as before, and when none is found the engine downloads the LGPL build from the nodemode-dev/formcut-binaries release on first run, checks every file's SHA-256 against `backend/app/ffmpeg_record.py`, and runs them as separate programs) | probing, encoding, bed cutting and fitting | LGPL-2.1-or-later for the downloaded build (`--disable-gpl --disable-nonfree`; libopus and libvpx BSD-3-Clause; source attached to the release); an installed one keeps its distributor's licence |
| WebKitGTK, GTK, libsoup and GStreamer plugins (in the Linux AppImage only, copied unmodified from the build machine; the deb and rpm use the system's own) | the web view and media playback of the desktop window on Linux | LGPL-2.1-or-later; the text ships in every package as `licenses/LGPL-2.1.txt` |
| librosa, soundfile, pyloudnorm, matplotlib, Markdown (pipeline tools, not part of a distributed build) | track analysis, plots and the plan's HTML copies | ISC, BSD-3-Clause, MIT, Matplotlib licence, BSD-3-Clause |
| PyInstaller, pyinstaller-hooks-contrib, altgraph (development only) | freezing the engine into the desktop sidecar | GPL-2.0-or-later with the bootloader exception; Apache-2.0 and GPL-2.0 per file; MIT |
| TypeScript, Vite, @tauri-apps/cli (development only) | type checking, bundling and building the desktop app | Apache-2.0, MIT, Apache-2.0 OR MIT |
| vitest, happy-dom (development only) | the interface tests and the document they run in | MIT, MIT |

Removed: the icon frames and the two icon sequences that were in `intro-ai-skillset/reference/own-work/` (`icon-source-frames/`, `icon-source-frames-white.svg`, `icon-open_final.html`, `icon-close_final.html`) were the owner's proprietary work, Copyright 2026 NodeAgentc, Inc., all rights reserved, never licensed under GPL-3.0-only, and were removed on 2026-11-28; no right is granted in copies obtained earlier. See `reference/own-work/PROPRIETARY.md` in that pack.

Versions, and whether each one ships in a desktop build, are in `LICENSES.md`. The full licence texts of everything a desktop build contains are in `THIRD-PARTY-NOTICES.txt`, which ships beside this file and is shown in the app under Preferences, General, About. Footage, music, stock photos and recordings in a kit belong to their owners; each asset records its own licence and credit in the kit.

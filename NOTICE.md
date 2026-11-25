# formpromo notices

formpromo is licensed under the GNU General Public License v3.0 (`LICENSE`). It includes or depends on the following work.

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
| Tauri, tauri-build, tauri-plugin-shell, tauri-plugin-dialog, @tauri-apps/api, @tauri-apps/plugin-dialog | the desktop shell, the engine sidecar and native file dialogs in `src-tauri` and `frontend` | Apache-2.0 OR MIT |
| regex, serde_json, rand | the shell's announce-line parsing, health reply and launch token | MIT OR Apache-2.0 |
| objc2, objc2-app-kit, objc2-foundation (macOS builds only) | the macOS title bar inset | MIT |
| xterm.js (`@xterm/xterm`, `@xterm/addon-fit`) | the agent terminal in the window | MIT |
| Inter and JetBrains Mono (`@fontsource`) | interface fonts, self-hosted | SIL Open Font License 1.1 |
| Natural Earth 1:110m land polygons, rasterised to a dot mask (`pipeline/film/world.js`) | the film renderer's world map | Public domain |
| Lucide icon glyph bodies, with portions after Feather (`pipeline/film/film.html`) | stand-in icons when a kit holds none | ISC, MIT |
| intro-ai-skillset and ui-ux-icons-skills (`.claude/skills`, mirrored in `.agents/skills`), the owner's skills, with icon sets under their own licences | agent guidance and an icon library; not part of a distributed build | GPL-3.0-only; icon sets ISC, MIT, MPL-2.0, Apache-2.0, CC-BY-4.0 and others, with notices in `assets/repos/icolab/LICENSES.md` |
| form-motiongraphic (`.claude/skills`), from lottiefiles/motion-design-skill, howseen-ai/claude-motion-design, Barty-Bart/motion-graphics, charlie947/motion-graphics-skills and haidrrrry/claude-remotion-skill | agent motion recipes; attribution in its `NOTICE`; not part of a distributed build | MIT |
| CC0 sound bank (Kenney and Freesound uploaders) and Geist fonts inside form-motiongraphic | sounds and fonts the sub-skills read; Mixkit sounds are only ever downloaded at run time into a user's project, never committed | CC0-1.0, SIL Open Font License 1.1 |
| FFmpeg 7.1.5 and ffprobe (not bundled: an installed one is used as before, and when none is found the engine downloads the LGPL build from the nodemode-dev/formcut-binaries release on first run, checks every file's SHA-256 against `backend/app/ffmpeg_record.py`, and runs them as separate programs) | probing, encoding, bed cutting and fitting | LGPL-2.1-or-later for the downloaded build (`--disable-gpl --disable-nonfree`; libopus and libvpx BSD-3-Clause; source attached to the release); an installed one keeps its distributor's licence |
| librosa, soundfile, pyloudnorm, matplotlib, Markdown (pipeline tools, not part of a distributed build) | track analysis, plots and the plan's HTML copies | ISC, BSD-3-Clause, MIT, Matplotlib licence, BSD-3-Clause |
| PyInstaller, pyinstaller-hooks-contrib, altgraph (development only) | freezing the engine into the desktop sidecar | GPL-2.0-or-later with the bootloader exception; Apache-2.0 and GPL-2.0 per file; MIT |
| TypeScript, Vite, @tauri-apps/cli (development only) | type checking, bundling and building the desktop app | Apache-2.0, MIT, Apache-2.0 OR MIT |
| vitest, happy-dom (development only) | the interface tests and the document they run in | MIT, MIT |

Versions, and whether each one ships in a desktop build, are in `LICENSES.md`. Footage, music, stock photos and recordings in a kit belong to their owners; each asset records its own licence and credit in the kit.

<p align="center">
  <img src="assets/app-icon/formpromo-256.png" width="128" height="128" alt="FormPromo icon: a card wall with a cursor">
</p>

<h1 align="center">FormPromo</h1>

<p align="center">
  <b>Promo films from your own media, style and sourced claims, from the FormAI family of apps.</b><br>
  Pick a template, render a film or hand off an editable project; agents drive it over MCP.<br>
  Free and open-source under GPL-3.0.
</p>

<p align="center">
  <img alt="Status: Live - v2.17.1" src="https://img.shields.io/badge/status-Live%20--%20v2.17.1-2ea043?style=flat-square">
  <img alt="version v2.17.1" src="https://img.shields.io/badge/version-v2.17.1-eef0f4?style=flat-square">
  <img alt="Python" src="https://img.shields.io/badge/Python-3776ab?style=flat-square&logo=python&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178c6?style=flat-square&logo=typescript&logoColor=white">
  <img alt="macOS, Windows, Linux" src="https://img.shields.io/badge/macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-native-2f7bf5?style=flat-square">
  <img alt="License: GPL-3.0-only" src="https://img.shields.io/badge/license-GPL--3.0--only-3a3a3a?style=flat-square">
</p>

<p align="center">
  <a href="https://formpromo.formai.tools/"><b>Download FormPromo on formai.tools</b></a> ·
  <a href="#run-it-from-source">Run it from source</a>
</p>

<br>

<p align="center">
  <img src="docs/images/formpromo-hero.jpg" alt="The Feature card wall template previewed in 16:9, 9:16 and 1:1, with the line And everything else. over a tilted wall of app cards" width="100%">
  <br>
  <sub>The Feature card wall template previewed in three aspects, built from a launch kit.</sub>
</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#everything-in-the-box">In the box</a> ·
  <a href="#built-for-agents">Agents</a> ·
  <a href="#under-the-hood">Under the hood</a> ·
  <a href="#download">Download</a> ·
  <a href="#run-it-from-source">Run from source</a>
</p>

<br>

<table>
  <tr>
    <td width="25%" valign="top"><h3>76 templates</h3>Teasers, launch films, end cards, loops and more, each cut for the aspect ratios it supports.</td>
    <td width="25%" valign="top"><h3>Sourced claims</h3>Every claim needs a source: a claim without one stops the film from building, and a claim still under check is marked Not yet verified on screen. Copy text is not checked.</td>
    <td width="25%" valign="top"><h3>Real projects</h3>Render an MP4, or hand off a FormCut project, FormVFX project or FormEncoder delivery. The target app must be installed, because it writes the project.</td>
    <td width="25%" valign="top"><h3>Agent-ready</h3>The same engine from the window, the command line and an MCP server with 37 tools.</td>
  </tr>
</table>

<br>

## Features

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/images/formpromo-templates.png" alt="The Templates page showing a grid of built-in templates with preview thumbnails" width="100%"><br><sub>Templates: 76 films, filtered by tag, aspect and host.</sub><h3>Pick a film</h3>Search the built-in templates, preview one in every aspect, then use it or duplicate it to make it yours.</td>
    <td width="50%" valign="top"><img src="docs/images/formpromo-kits.png" alt="The Kits page listing the sample kit's assets with thumbnails, roles and licences" width="100%"><br><sub>Kits: images, video, audio and logos, each with a licence.</sub><h3>Fill a kit</h3>Drop in your media and give every file a licence. The kit holds the style, the music and the claims too.</td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="docs/images/formpromo-claims.png" alt="The Info and claims page with the product card and a list of verified claims and their sources" width="100%"><br><sub>Info and claims: what the film says, and where each line comes from.</sub><h3>Claims with sources</h3>Each claim is tied to a document, code, a measurement or a note from you. A claim with no source, or one still marked to be checked, stops the film from building.</td>
    <td width="50%" valign="top"><h3>Many outputs, one build</h3>A build writes one promo document. From it FormPromo plays a preview, renders the MP4, writes a FormCut or FormVFX project, or has FormEncoder deliver every aspect. The FormCut, FormVFX or FormEncoder app must be installed, because it writes the project.</td>
  </tr>
</table>

## Everything in the box

<table>
  <tr>
    <td width="33%" valign="top"><h4>76 templates</h4>Agent act · Before and after · End card and CTA · Feature card wall · Feature spotlight · Launch film · Logo sting</td>
    <td width="33%" valign="top"><h4>Kit contents</h4>Images · Takes · Still sets · Logos · Audio · Palette and type · Targets and motion · Evidence and charts</td>
    <td width="33%" valign="top"><h4>Formats</h4>Aspects: 16:9 · 9:16 · 1:1 · 4:5 · 3:4 · 9:19 · Exports: MP4 · GIF · SRT · <code>.fc</code> · <code>.fvxproj</code> · Template: <code>.fptemplate</code></td>
  </tr>
</table>

## Built for agents

The window, the command line and the MCP server all call the same engine, and the MCP server exposes 37 tools. With `wait: false`, `export_film`, `export_formcut`, `export_formvfx` and `encode` start a job in the render queue and return its id at once; `job_status` reports its state, progress and output file, and `job_cancel` stops a job the agent started.

```sh
./formpromo serve                      # the engine on http://127.0.0.1:8350, this computer only
./formpromo run mcp                    # MCP server on stdio for Claude Code, Codex, OpenCode, Grok Build, Cursor and Antigravity; --check prints the version and the number of tools
./formpromo agents install             # add the server and the harness skill to Claude Code, Codex, Cursor, Antigravity (~/.gemini/config/mcp_config.json) and Grok Build (~/.grok/config.toml)
./formpromo template list              # built-in and your own templates
./formpromo export film --kit my-app --template feature-spotlight --cut s30 --out ~/Promos/spotlight.mp4
```

`.mcp.json`, `.codex/config.toml` and `.cursor/mcp.json` are already wired in this repo. In the window, the terminal dock opens Claude Code, Codex, OpenCode, Grok Build, Cursor or Antigravity in a tab with the FormPromo server already connected (OpenCode through an `opencode.json` of its own tab folder), runs the model you chose for Ollama, and installs a missing one with one click, showing the maker's install command as it runs. A changing tool asks in the FormPromo window on each call (deny, once, or always for that tool until FormPromo restarts). See [`AGENTS.md`](AGENTS.md).

**Providers and the Assistant.** Preferences, Providers sets a language model provider: OpenCode (`https://opencode.ai/inference/openai/v1`, the endpoint picked per model), OpenCode Go, Anthropic, OpenAI, xAI, Google, OpenRouter, Ollama, LM Studio, or any OpenAI-compatible address of your own, with its model and key. Keys go to the system keychain, or to an encrypted file readable only by you when there is none, and only ever to their own provider. The Assistant, a tab in the terminal dock (View, Assistant), runs FormPromo's own commands through the model's tool calls; it is off until you turn it on there.

**Menus.** On Linux and Windows FormPromo draws its own titlebar: its icon, File, Edit, View, Window and Help, the title, and minimise, maximise and close; drag or double-click empty titlebar space. On Linux, Preferences, Interface, Use the desktop's titlebar gives the window back to the desktop and puts the menus in a row under it. On macOS the menus are only in the menu bar at the top of the screen.

## Android

FormPromo for Android (Android 14 or newer, arm64) is the same window and the same engine in a small app: kits, style, claims, templates, the editor and the preview work as on a computer, laid out for a desktop-size window with a mouse, a tablet, or a phone. Render film draws every frame on the device and encodes the MP4 with FFmpeg, then asks where to save it, as an exported template does. The Loop export and FormCut, FormVFX and FormEncoder projects stay on the computer, and the app says so. Agents run in Termux: the dock's Termux tab starts Claude Code, Codex, OpenCode and Grok Build when Termux has them. `.fptemplate` files open from other apps, and pictures, video and audio shared to FormPromo join the kit you are working on. `setup/build_android` builds the APK; [`android/README.md`](android/README.md) says how it works.

## Under the hood

- **Engine:** a Python FastAPI service; the window is vanilla TypeScript and Vite, served by the engine at `/`.
- **Desktop:** a Tauri shell starts the frozen (PyInstaller) engine on a free port with a fresh launch token.
- **Films:** a deterministic HTML timeline rendered frame by frame in headless Chromium, with the music deciding every cut.
- **Contracts:** the kit, template and promo document are JSON Schemas in [`contracts/`](contracts).
- **Panel:** `plugins/formvfx-panel` lays a promo into an open FormVFX project, built as a byte-identical `.formpkg`.
- **Tested:** engine and interface suites (request guard, consent, MCP, versions, boot, release profiles, window smoke), run in CI.

<!-- formbench:start -->
## FormBench

<p>
  <a href="https://formai.tools/benchmarks/formpromo/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://formai.tools/benchmarks/formpromo/score-dark.svg">
      <img src="https://formai.tools/benchmarks/formpromo/score.svg" alt="FormPromo's current FormBench scores: Parity and Beyond" width="720">
    </picture>
  </a>
</p>

How FormPromo compares with what it replaces and with its open rivals, check by check: [formai.tools/benchmarks/formpromo](https://formai.tools/benchmarks/formpromo/). The picture always shows the newest scores.
<!-- formbench:end -->

## Download

| Platform | Download | Release |
|---|---|---|
| macOS | [Download FormPromo for macOS](https://formai.tools/get/formpromo/macos) | [FormPromo releases](https://github.com/nodemode-dev/formpromo/releases) |
| Windows | [Download FormPromo for Windows](https://formai.tools/get/formpromo/windows) | [FormPromo releases](https://github.com/nodemode-dev/formpromo/releases) |
| Linux | [Download FormPromo for Linux](https://formai.tools/get/formpromo/linux) | [FormPromo releases](https://github.com/nodemode-dev/formpromo/releases) |

All FormPromo builds are compiled and released from [FormCompiler](https://github.com/nodemode-dev/formcompiler); this repo holds the source.

## Run it from source

Prefer it in your browser, or want to contribute? Run the web UI straight from this repo.

**Requires:** Python 3.11 or newer, Node 20.19 or newer, and ffmpeg on your PATH (Film export also uses Chromium from Playwright, which `./formpromo install-desktop` adds).

```sh
git clone git@github.com:nodemode-dev/formpromo.git
cd formpromo
./formpromo_oc_install   # engine venv and window packages
./formpromo              # builds the window if needed, then opens it
```

`./formpromo dev` runs the engine (port 8350, `FORMPROMO_PORT`) and Vite (port 5350) together, and `./formpromo desktop dev` opens the desktop shell. On Windows use `formpromo_oc_install.bat` and `formpromo.bat`. Footage, music, kits and renders live in the workspace (`FORMPROMO_WORKSPACE`, default `workspace/`, ignored by git).

**Contributing:** branch from `main`, keep changes to source here, and leave packaging and releases to formcompiler. Branches go to `main`. See [`CONTRIBUTING.md`](CONTRIBUTING.md), [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md), [`.docs/BRANCHING.md`](.docs/BRANCHING.md) and [`AGENTS.md`](AGENTS.md). Report security issues privately as [`SECURITY.md`](SECURITY.md) describes.

## Repository

| Path | What it is |
|---|---|
| `backend/app/` | The engine: kits, templates, resolver, music, outputs, and the agent stack |
| `frontend/` | The window: vanilla TypeScript and Vite |
| `src-tauri/` | The desktop shell (Tauri, Rust) |
| `android/` | The Android app (Kotlin, Chaquopy), built by `setup/build_android` |
| `templates/builtin/` | The 76 built-in templates, one folder each |
| `pipeline/` | Capture, audio, timeline and render scripts behind the films |

Docs: [`.docs/wiki`](.docs/wiki) · Agents: [`CLAUDE.md`](CLAUDE.md), [`AGENTS.md`](AGENTS.md) · Contributing: [`.docs/BRANCHING.md`](.docs/BRANCHING.md)

## Code size

Lines that are not blank, in files git tracks, by area (`./formpromo counts` prints this table and `--check` fails in CI when it is out of date):

| Area | Files | Lines |
| --- | ---: | ---: |
| Engine service (Python) | 84 | 11,792 |
| Interface (TypeScript) | 82 | 16,846 |
| Interface styles (CSS) | 26 | 2,213 |
| Desktop shell (Rust, Tauri) | 11 | 949 |
| FormVFX panel | 10 | 1,124 |
| Setup and CLI | 38 | 2,666 |
| Film pipeline (v1, Python and HTML) | 71 | 10,105 |
| Contracts (JSON Schema) | 4 | 15,604 |
| Total | 326 | 61,299 |

<br>

---

## Maintainers

| Maintainer | Role |
|---|---|
| [@nodemode-ai](https://github.com/nodemode-ai) | Owner |
| [@gbarnai](https://github.com/gbarnai) | Co-owner |

Code owners are set in [`.github/CODEOWNERS`](.github/CODEOWNERS).

## License

FormPromo is licensed under the GNU General Public License v3.0 only ([`LICENSE`](LICENSE), SPDX `GPL-3.0-only`). Copyright 2026 NodeAgentc, Inc. Third-party notices: [`NOTICE.md`](NOTICE.md), [`LICENSES.md`](LICENSES.md) (what each component is and why) and [`THIRD-PARTY-NOTICES.txt`](THIRD-PARTY-NOTICES.txt) (their full licence texts, written and checked by `./formpromo notices`). Footage, music and stock photos belong to their owners and are not in this repo.

<sub>Claude Code, Codex, OpenCode, Cursor, Antigravity, Grok Build, Ollama, Android, Chromium and FFmpeg are trademarks of their respective owners. FormPromo is an independent project and is not affiliated with or endorsed by them.</sub>

<sub>FormPromo is built and released for macOS, Windows and Linux.</sub>

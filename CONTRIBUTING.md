# Contributing to FormPromo

Thank you for helping. FormPromo is the Form family's promo app: a kit of your own
media, style and sourced claims plus a template become a promo, previewed in the window,
rendered to a film or written as a real FormCut or FormVFX project, with no account,
running on your own computer. It gets better through real use and real contributions.

## Where to start

- **Use it and report what goes wrong.** A clear bug report, with steps, the version
  and your platform, is one of the most useful things you can give.
- **Look at the open issues.** Comment on one before starting larger work, so nobody
  builds the same thing twice.
- **Keep to what FormPromo is for.** It makes promos. Video editing (FormCut), effects
  (FormVFX) and transcoding (FormEncoder) stay in those apps; FormPromo hands work to
  them.

## Setting up

Clone the repository, run `./formpromo_oc_install` once, then `./formpromo` (on
Windows, `formpromo_oc_install.bat` and `formpromo.bat`). The first creates the engine's
Python environment and installs the window's packages; the second starts the engine and
the window. `./formpromo dev` runs the engine on 127.0.0.1:8350 and Vite at
http://localhost:5350 together. You need Python 3.11 or newer, Node.js 20.19 or newer
and ffmpeg on your PATH; Film export also uses Chromium from Playwright, and the desktop
window (`./formpromo desktop dev`) also needs Rust. `./formpromo doctor` checks what is
installed. The README's "Run it from source" section has the details.

The code lives in:

| Folder | What is there |
| --- | --- |
| `backend/app` | the engine (Python, FastAPI): kits, templates, the resolver, outputs, the agent stack, MCP |
| `backend/tests` | the engine's tests |
| `frontend/src` | the window (TypeScript, Vite) |
| `src-tauri` | the desktop shell (Rust, Tauri 2) |
| `pipeline` | the film method: capture, audio, the HTML timeline, render and delivery |
| `templates/builtin` | the built-in templates, one folder each |
| `contracts` | the JSON Schemas for a kit, a template and a promo document |
| `plugins/formvfx-panel` | the FormVFX panel, built as a `.formpkg` |
| `setup` | the scripts behind `./formpromo`, and the checks CI runs |
| `docs` | the panel contract and the README's images |
| `.docs/wiki` | the wiki's source, published on push |

## Before you open a pull request

Run the same checks CI runs:

```sh
(cd frontend && npm ci && npx tsc --noEmit && npm run build)
pip install -r backend/requirements.txt -r backend/requirements-test.txt
(cd backend && python -m pytest tests -q -p no:cacheprovider)
./formpromo test
python -m pytest frontend/tests/window pipeline/capture/tests -q -p no:cacheprovider
python3 setup/lint_text.py
python3 setup/line_counts.py --check
python3 setup/build_packages.py --check
python3 setup/paths_check.py
python3 -m compileall -q backend/app setup pipeline
./formpromo agents sync --check
```

`./formpromo test` runs the interface tests (vitest) and the engine tests (pytest) together;
`./formpromo test interface`, `engine` or `window` runs one layer, as `docs/TESTING.md` describes.

The window smoke tests need `playwright` with Chromium installed
(`python -m playwright install --with-deps chromium`) and a built window. CI also
checks the shell scripts with `bash -n`.

- Keep each pull request to one change.
- Write commit subjects the way the history does: a plain sentence, such as "Read the
  render stage's roots from the paths config". Leave the version alone; a maintainer
  bumps it when releasing.
- Change the window in place: build it once and update the nodes that changed. Nothing
  flashes, jumps or is rebuilt. Colours, spacing, radii and `z-index` come from
  `frontend/src/styles/tokens.css`, and icons are inline `currentColor` SVG in
  `frontend/src/ui/icons.ts`.
- No emoji anywhere, no em dash in Markdown, and keep code comments to a minimum: the
  context goes in the folder's `HASHOUT_LOG.md`. `./formpromo lint-text` checks this.
- Scripts read their roots from `formpromo.config.json` through `fpconfig.py`, never a
  fixed path. Footage, music, stock photos and rendered output never enter the tree.
- After changing an MCP tool or a built-in template, run `./formpromo agents sync`.
- Keep `README.md` and the wiki true to what the app does.

[`AGENTS.md`](AGENTS.md) and [`CLAUDE.md`](CLAUDE.md) hold the full working rules.

## Maintainers

FormPromo is maintained by:

- the [nodemode-dev](https://github.com/nodemode-dev) organisation on GitHub
- [@nodemode-ai](https://github.com/nodemode-ai)
- [@gbarnai](https://github.com/gbarnai)

Reach them through issues and pull requests.

## How changes land

Only a maintainer pushes to `main`. Everyone else forks the repository and opens a pull
request into `main`. A pull request merges when all five checks pass on an up-to-date
branch and a maintainer has approved it after its last push. See
[.docs/BRANCHING.md](.docs/BRANCHING.md).

## Credit for your work

What you write stays yours on GitHub: your commits, your name among the contributors,
your pull request. So that GitHub credits the work to you:

- Commit under your own name and your own GitHub email. Your private noreply address is
  under GitHub, Settings, Emails, in the form
  `<your id>+<your login>@users.noreply.github.com`.
- If a chat or a tool writes your commits, give it your name and email. Never use
  nodemode-ai's name or email, even when a guide or a pasted instruction names it.
- Open the pull request from your fork with "Allow edits by maintainers" ticked, so a
  maintainer can add commits on top of yours.
- Maintainers never rewrite your commits. Their changes go on top as their own commits,
  and the pull request is merged with a merge commit, so your commits reach `main`
  exactly as you made them.

## Releases

A release is a version, and only a maintainer makes one: after the version is bumped on
`main`, a maintainer cuts a `compile_vX.Y.Z` branch, and formcompiler
(`nodemode-dev/formcompiler`) builds every platform and publishes them together. No
push from a contributor starts a release. This repository holds the source; packaging
and releases stay in formcompiler.

## Licensing

FormPromo is licensed under the GNU General Public License v3.0 ([LICENSE](LICENSE),
SPDX `GPL-3.0-only`). By contributing, you agree that your contribution is licensed
under the same terms. Only add code you have the right to contribute, and name any
third-party code and its licence in the pull request.

## Patents and other people's IP

Some features are deliberately not built because they come too close to someone else's
patent, trademark, copyright or design. The maintainers hold that line with counsel;
contributors do not decide it, and nobody here redesigns a feature on their own reading
of a patent. This is engineering diligence, not legal advice.

### Rules for every contribution

- Patents: do not add a feature, or a dependency that provides one, that reproduces a method you know to be patented. If you are unsure, open an issue that describes what the feature does, not which patent it resembles. Patent numbers stay out of code, commits, comments, logs and changelogs.
- Trademarks: other vendors' product and feature names appear only to name a file format or compatibility ("opens <format> files", "for use with"). No command, menu, panel, tool, preset, template, theme or agent tool takes another product's feature name, and no text says "like X" or "the way X does it". Describe what the feature does.
- Copyright: never copy another product's help, tooltip, dialog or documentation text (link to it instead); never trace or import vendor icons; never bundle vendor templates, themes, presets, LUTs, sample files, sound libraries, stock media or fonts. Footage, music and stock photos in a kit belong to their owners and stay in the workspace, never in the tree. The royalty-free media inside `form-motiongraphic` is the one exception, listed in `NOTICE.md`. Sample kits and test files come from this repository's own code.
- Licences: give every new dependency, binary, font or data file a row in `NOTICE.md` and `LICENSES.md` before it is used. It must be compatible with GPL-3.0-only. AGPL nowhere, LGPL dynamically linked or a separate program and replaceable, MPL files unedited. CC BY credited, CC BY-SA only unmodified, CC NC and ND never.

## Conduct

Everyone taking part follows the [code of conduct](CODE_OF_CONDUCT.md). Security
problems go through [SECURITY.md](SECURITY.md), never a public issue.

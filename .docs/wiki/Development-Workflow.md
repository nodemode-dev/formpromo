# Development Workflow

How changes are made in this repository. The branch model and tag format are in `.docs/BRANCHING.md`; the release steps are on [[Releasing]].

## Conventions

- **HASHOUT logs, not comments.** No comments are added to code. The context for a change goes in the log of the layer it touches: `backend/HASHOUT_LOG.md`, `frontend/HASHOUT_LOG.md`, `pipeline/HASHOUT_LOG.md`, `android/HASHOUT_LOG.md`, `plugins/formvfx-panel/HASHOUT_LOG.md`. Read the log before editing that layer. Planning documents (DEV_PLAN, BUILD_NOTES, the root HASHOUT_LOG) ship in the planning sidecar, not in this tree.
- **Surgical edits.** Existing files are changed by hand, one region at a time. No scripted rewrites, no patches applied.
- **Versions** are written `vX.Y.Z` with dots, and a patch number never reaches two digits.
- **Commits** of nodemode-ai's own work have one author and committer, `nodemode-ai <mackin@nodemode.ai>`, and no attribution trailers (`CLAUDE.md`, Commits). A contributor, and any chat or agent working for one, commits under the contributor's own name and GitHub email, and nobody else's commits are re-authored, re-signed, squashed or rebased. Subjects follow `type(area): summary`.
- **Text rules.** No emoji anywhere, no em dash in Markdown; `./formpromo lint-text` checks.
- **No fixed paths.** A new root goes into `formpromo.config.json` and `pipeline/config.py`; `./formpromo paths-check` fails on fixed home or scratch paths.
- **No media in the tree.** Footage, music, stock photos and renders live in the workspace.
- **Agent skills follow the engine.** After changing tools or templates run `./formpromo agents sync`.
- **Code size table.** `./formpromo counts` rewrites the README table; CI fails when it is stale.

## Tests

`./formpromo test` runs the interface (vitest) and engine (pytest) suites; `./formpromo test window` runs the Playwright window smoke and the capture redaction tests (it needs a built window). `docs/TESTING.md` explains the layers and what a test must do.

## What CI runs

`.github/workflows/checks.yml` runs on pull requests to main and on pushes to `main` and `compile_v*`:

| Job | What it runs |
|---|---|
| test | Engine tests with the family layers, `./formpromo agents sync --check`, `python setup/notices.py --check`, `python setup/no_telemetry.py` (no telemetry package in anything that ships or builds) |
| android-start | `setup/android_start_check` on Python 3.13 with only the Android packages: the engine starts twice, the second time after a kill |
| tests | `npm test` in `frontend`, then `python -m pytest` in `backend` |
| hygiene | `setup/lint_text.py`, `bash -n` on every shell script, `compileall` of `backend/app`, `setup` and `pipeline`, `setup/line_counts.py --check` |
| packages | `setup/build_packages.py --check` (the panel builds the same bytes twice), `setup/paths_check.py` |
| frontend | `npx tsc --noEmit` and `npm run build` |
| window | The window smoke at 4x CPU slowdown (F7) and capture redaction, with Playwright's Chromium |

`.github/workflows/wiki.yml` publishes `.docs/wiki` to the GitHub wiki on pushes to main that touch it.

## Pull requests

Branch from main, keep the change to one subject, open a pull request into main, and merge it with a merge commit. The owner pushes and merges. Packaging and releases are left to formcompiler.

## Related

[[Getting-Started]] · [[Releasing]] · [[Troubleshooting]]

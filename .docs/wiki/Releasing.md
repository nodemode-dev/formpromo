# Releasing

formcompiler (nodemode-dev/formcompiler, its apps/formpromo.json) builds and publishes FormPromo; this repository never uploads a release itself.

1. Bump the version everywhere it is written: `VERSION`, `backend/app/__init__.py`, `frontend/package.json` and its lock, `frontend/src/version.ts`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` and its lock, and the README's version badge and its Live status badge (`status-Live%20--%20vX.Y.Z`). The status strip's version in `frontend/index.html` is filled from `frontend/package.json` at build time; leave its placeholder alone. Add the version's section to `CHANGELOG.md`. The F4 test fails when they disagree.
2. Commit the bump as `chore(release): X.Y.Z` (the last one, `chore(release): 2.14.1`, touched exactly the files listed above: `git show --stat 725cc67`). The work lands on a branch named for it (`fix/...`, `feat/...`) and reaches main through a pull request merged with a merge commit, never squashed; the owner pushes and merges with the family's fpush flow. `checks.yml` must pass on the merge commit.
3. Cut `compile_vX.Y.Z` from that commit and push it. formcompiler (the formai-build workflow) waits for a green `checks` run there, builds on macOS, Linux and Windows, builds the panel package, and drafts the release `formpromo-vX.Y.Z` with the installers, the `.formpkg`, SHA256SUMS.txt and the changelog section. The Android APK is built through formcompiler's experimental android extra, which runs `setup/build_android`; whether a given release carries an APK depends on that extra.
4. Publish the draft. The version's tag in this repository reads `vX.Y.Z`, with dots (the latest is `v2.14.1`). The catalogue then lists FormPromo, where FormPortal finds it. The panel's `.formpkg` is a file of the release and is not in the catalogue, because it is not installed through FormPortal (`plugins/formvfx-panel/README.md`). The `formpromo-updates` feed points the desktop app's updater at it.

## The CHANGELOG

Each version gets a section `## vX.Y.Z · YYYY-MM-DD` at the top of `CHANGELOG.md`, written for the person using the app, with a closing Checked line that says what was run and what was not. A patch number never reaches two digits: after vX.Y.9 comes vX.(Y+1).0.

## What CI checks

| Job | Checks |
| --- | --- |
| test | the family test layers (guard, consent, MCP, versions, boot, release profiles), that the agent skills follow the engine (`agents sync --check`) and that the notices cover what ships (`setup/notices.py --check`) |
| tests | the interface tests (`npm test`) and the engine tests (`python -m pytest`) |
| hygiene | the text rules, that every shell script parses, that the Python compiles, and that the README's Code size table is current |
| packages | the FormVFX panel builds the same bytes twice, and no fixed home or scratch paths |
| frontend | type-check and build |
| window | the window smoke at 4x CPU slowdown with no layout shift, and capture redaction |

See `.docs/BRANCHING.md` for the branch rules, and [[Development-Workflow]] for the conventions.

# Releasing

formcompiler (nodemode-dev/formcompiler, `apps/formpromo.json`) builds and publishes FormPromo; this repository never uploads a release itself.

1. Bump the version everywhere it is written: `VERSION`, `backend/app/__init__.py`, `frontend/package.json` and its lock, `frontend/src/version.ts`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` and its lock, and the README's version badge and its Live status badge (`status-Live%20--%20vX.Y.Z`). The status strip's version in `frontend/index.html` is filled from `frontend/package.json` at build time; leave its placeholder alone. Add the version's section to `CHANGELOG.md`. The F4 test fails when they disagree.
2. Commit "Release vX.Y.Z" on main and let `checks.yml` pass on it.
3. Cut `compile_vX.Y.Z` from that commit and push it. formcompiler waits for a green `checks` run there, builds on macOS, Linux and Windows, builds the panel package, and drafts the release `formpromo-vX.Y.Z` with the installers, the `.formpkg`, `SHA256SUMS.txt` and the changelog section.
4. Publish the draft. The catalogue then lists FormPromo and the panel, where FormPortal finds both, and the `formpromo-updates` feed points the desktop app's updater at it.

## What CI checks

| Job | Checks |
| --- | --- |
| test | the family test layers (guard, consent, MCP, versions, boot, strip profiles) and that the agent skills follow the engine |
| hygiene | the text rules, that every shell script parses, that the Python compiles, and that the README's Code size table is current |
| packages | the FormVFX panel builds the same bytes twice, and no fixed home or scratch paths |
| frontend | type-check and build |
| window | the window smoke at 4x CPU slowdown with no layout shift, and capture redaction |

See [Branching](https://github.com/nodemode-dev/formpromo/blob/main/.docs/BRANCHING.md) for the branch rules.

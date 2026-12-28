# Branching

| Branch | What it is | Who writes it |
| --- | --- | --- |
| `main` | The released line. Every commit builds, and `checks.yml` runs on each push and pull request | nodemode-ai, by hand or through a pull request |
| `compile_vX.Y.Z` | Cut from the release merge on main; formcompiler builds the release from it once `checks` is green at that commit | Pushed once per release, never moved |
| `feat/<area>-<version>`, `fix/<area>-<version>`, `docs/<slug>` | A version's work or a documentation change, cut from main | nodemode-ai, or a contributor on a fork; merged into main by pull request |

Main is the release branch. Tags read `vX.Y.Z`, always with dots (`v2.14.1`), and live on main only.

## Rules

- One author and committer on every commit of nodemode-ai's own work, `nodemode-ai <mackin@nodemode.ai>`, signed when pushed. A contributor, and any chat or agent working for one, commits under the contributor's own name and GitHub email, and nobody else's commits are re-authored, re-signed, squashed or rebased. No trailers.
- Subjects follow `type(area): summary` (`feat(android): ...`, `fix(ffmpeg): ...`, `docs(wiki): ...`). Older history used plain sentences such as "Release v2.6.0".
- A version's work lands on its branch as several commits and ends with `chore(release): X.Y.Z`, which bumps the version everywhere it is written and adds the CHANGELOG section.
- Pull requests merge into main with a merge commit, never squashed or rebased, so the branch's commits stay as written.
- A patch number never reaches two digits: after vX.Y.9 comes vX.(Y+1).0.
- A branch is deleted after its pull request merges.
- History on main and on `compile_v*` is never rewritten once pushed.

## Updates

The desktop app's updater reads latest.json from the `formpromo-updates` release in nodemode-dev/formcompiler. formcompiler writes it after a release is published; this repository never uploads to it.

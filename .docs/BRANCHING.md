# Branching

| Branch | What it is | Who writes it |
| --- | --- | --- |
| `main` | The released line. Every commit builds, and `checks.yml` runs on each push and pull request | nodemode-ai, by hand or through a pull request |
| `compile_vX.Y.Z` | Cut from the "Release vX.Y.Z" commit on main; formcompiler builds the release from it once `checks` is green at that commit | Pushed once per release, never moved |
| `archive/before-repo` | The line as it stood at v1.1.0, before the app, kept for reference | Never written again |

## Rules

- One author and committer on every commit, `nodemode-ai <mackin@nodemode.ai>`, signed when pushed. No trailers.
- Subjects are plain sentences: "Release v2.6.0", "Add the updater with the formpromo-updates feed".
- A version's work lands on main as several commits and ends with "Release vX.Y.Z", which bumps the version everywhere it is written and adds the CHANGELOG section.
- A patch number never reaches two digits: after vX.Y.9 comes vX.(Y+1).0.
- A feature branch, when one is used, is named for its work (`panel-formcut`), merged into main by pull request and deleted after.
- History on main and on `compile_v*` is never rewritten once pushed.

## Updates

The desktop app's updater reads `latest.json` from the `formpromo-updates` release in nodemode-dev/formcompiler. formcompiler writes it after a release is published; this repository never uploads to it.

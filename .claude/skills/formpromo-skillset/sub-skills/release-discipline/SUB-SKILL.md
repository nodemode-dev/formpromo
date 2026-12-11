---
name: release-discipline
description: Versions, commits, the planning sidecar and the two-zip hand-back for FormPromo.
---

# Release discipline

- Versions are `v*.*.*` with dots, and a patch never reaches two digits. These sites move together: `VERSION`, the README version badge and its Live status badge, and `__version__` in `backend/app/__init__.py` (the full list is in `.docs/wiki/Releasing.md`). The bump is the last commit of a release.
- One commit per coherent change, subjects as plain sentences in this repo's style, bodies saying what changed, why, and what was run; when something was not run, the body says so.
- Every commit's author and committer is `nodemode-ai <mackin@nodemode.ai>`, passed per commit, with no Co-Authored-By, Claude-Session or Generated-with line.
- The planning documents (DEV_PLAN, BUILD_NOTES, the root HASHOUT_LOG, TEST_PLAN) live in the sidecar, never in the tree. Each release hands back `formpromo_vX.Y.Z.zip` (with `.git`, without `backend/venv` or `workspace/`) and `formpromo_planning_docs_sidecar_vX.Y.Z.zip`.
- Tests are only those the family test plan names for FormPromo; anything else goes into TEST_PLAN.md.

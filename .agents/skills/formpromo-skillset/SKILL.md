---
name: formpromo-skillset
description: "Changing FormPromo's own code. Use for any work on the formpromo repository: the engine (kits, templates, the resolver, ingest, staging), the contracts and their schemas, the FastAPI service, the agent stack (request guard, launch, window and in-app tokens, consent, MCP over HTTP and stdio, client install, agents sync), the formpromo command line and dispatcher, the HTML timeline and the capture and render pipeline, the built-in templates, the install scripts, releases and the planning sidecar. Triggers on formpromo code, FormPromo engine, resolver, promo document, kit schema, template schema, LocalGuard, consent gate, formpromo mcp, agents sync, timeline.html, promo-lab-kit pipeline, or a FormPromo bug."
---

# FormPromo skillset

Route the change, read the living log for that area, then edit by hand.

## Subsystem map

| Area | Where | Log |
| --- | --- | --- |
| Contracts: kit, template, promo document | `contracts/*.schema.json`, `contracts/README.md` | the README itself |
| Engine, no UI | `backend/app/engine/` (paths, schema, ingest, kits, templates, resolve, stage, music) | `backend/HASHOUT_LOG.md` |
| Command line and dispatcher | `backend/app/cli.py`, `backend/app/launch.py`, `./formpromo`, `formpromo.bat` | `backend/HASHOUT_LOG.md` |
| Service | `backend/app/main.py`, `backend/app/api.py`, `backend/app/server.py` | `backend/HASHOUT_LOG.md` |
| Agent stack | `backend/app/agent/`, `setup/mcp_stdio.py`, `setup/agents.py` | `backend/HASHOUT_LOG.md` |
| Pipeline and timeline | `pipeline/`, `pipeline/timeline/timeline.html`, `data/` | `pipeline/HASHOUT_LOG.md` |
| Templates | `templates/builtin/[id]/template.json` | `contracts/README.md` |

Specialists: `sub-skills/engine-and-contracts/SUB-SKILL.md`, `sub-skills/agent-stack/SUB-SKILL.md`, `sub-skills/pipeline-and-timeline/SUB-SKILL.md`, `sub-skills/release-discipline/SUB-SKILL.md`.

## Invariants that break silently

- The resolver's 26 s build on Graphite Run must equal `examples/formvis-launch/c26__graphite-run.document.json`. Any change to resolve.py, the Launch film template or the formvis kit is checked against it.
- The engine imports neither FastAPI nor the agent package; the service and the agent stack call the engine, never the reverse.
- Every request reaches a router only through LocalGuard. A new route under `/api/` that changes anything also requires the window session (`require_window`); agents change things only through MCP tools, which pass the consent gate.
- `backend/app/agent/agent_config.py` is the only file of the agent stack that should differ from the family standard (`AGENT_STACK_STANDARD.md` in the formai.tools sidecar).
- After changing a tool or a built-in template, run `./formpromo agents sync`; `./formpromo agents sync --check` fails while the generated references or the `.agents/skills` mirror drift.

## Rules

Surgical, hand-made edits; no scripted rewrites; no comments in code (context goes to the HASHOUT_LOG beside it); no emoji; no em dash in Markdown; `v*.*.*` versions with no two-digit patch. Commits are `nodemode-ai <mackin@nodemode.ai>` with no attribution trailers (see `CLAUDE.md`).

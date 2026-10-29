---
name: agent-stack
description: Changing FormPromo's request guard, tokens, consent, MCP server, stdio relay, client install or agents sync.
---

# Agent stack

FormPromo's agent stack follows the family `AGENT_STACK_STANDARD.md` (formai.tools sidecar), in formvfx's shape. `agent_config.py` is the per-app seam: ids, env prefix, ports, origins, the agent folder, and `gated_action`.

## The pieces

- `local_guard.py`: G1 loopback Host, a loopback client, G2 Origin equal to an allowed origin by parsed scheme, host and port (`null` refused), G3 no Origin passes, G4 no Origin plus `Sec-Fetch-Site: cross-site` refused, and the `x-formpromo-local` header on every changing `/api/` request. Sockets close with 4403.
- `session.py`: T1 the launch token (`FORMPROMO_LAUNCH_TOKEN`, made by `serve` when absent), traded once at `POST /api/agent/session` for an HttpOnly, SameSite Strict cookie holding an HMAC of it (T2, the window). T3 the in-app token (`x-formpromo-inapp`) for agents FormPromo starts itself. Every comparison is `compare_digest`.
- `consent.py`: policy ask, allowed or blocked (`agents.json` in the data folder; `FORMPROMO_AGENTS` forces it). Read-only tools never ask; `gated_action` asks every time; a decline blocks that agent for 600 s; one lock shares a prompt; no window under ask refuses with "Open FormPromo to approve".
- `../routers/agents.py`: the window's routes and socket; every changing route requires T2, so an agent can never answer its own prompt or change the policy.
- `../routers/mcp.py`: `POST /mcp`, JSON-RPC by hand (no SDK), protocol versions 2025-03-26 to 2026-07-28.
- `stdio.py` and `setup/mcp_stdio.py`: the relay; loopback URLs only, offline `ping`, 900 s requests, autostart unless `FORMPROMO_MCP_AUTOSTART=0`.
- `connect.py` and `setup/agents.py`: install for claude, codex, cursor and claude-desktop with backups; `sync` regenerates `references/tools.md` and `references/templates.md` and mirrors skills to `.agents/skills`.
- `workspace.py`: the agent folder (`~/FormPromo/Agent`, `FORMPROMO_AGENT_DIR`), made only when a terminal opens, with `CLAUDE.md` and `AGENTS.md` from `agent/templates/`, the client configs, a `bin/formpromo` shim and the harness skill.
- `terminal.py` and `../routers/terminal.py`: the frozen terminal contract (standard section 5). Opening needs T2; a terminal always starts in the agent folder; every `FORMPROMO_` variable is dropped from the child except the port, data folder, config and roots, and only a window-opened terminal gets the in-app token. MCP `terminal_open` asks every time and makes a terminal owned by that agent; `terminal_send` and `terminal_read` reach only the caller's own.
- `claude_code.py` and `../routers/claude.py`: locating Claude Code, its environment filter, the inline http MCP config with T3, `/api/agent/claude/status` and `/open`, and `./formpromo claude` (Claude Code in the agent folder over the stdio relay, without tokens).

## After a change

Run the family layers (`cd backend && venv/bin/python -m pytest tests -q -p no:cacheprovider`: F1 guard, F2 consent, F3 MCP, F4 versions, F5 boot, F9 strip profiles) and `./formpromo agents sync --check`. The tests are copies of `family_test_templates`; only `conftest.py`'s config block is FormPromo's.

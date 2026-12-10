---
name: agent-stack
description: Changing FormPromo's request guard, tokens, consent, MCP server, stdio relay, client install or agents sync.
---

# Agent stack

FormPromo's agent stack follows the family `AGENT_STACK_STANDARD.md` (formai.tools sidecar), in formvfx's shape. `agent_config.py` is the per-app seam: ids, env prefix, ports, origins, the agent folder, and `gated_action`.

## The pieces

- `local_guard.py`: G1 loopback Host, a loopback client, G2 Origin equal to an allowed origin by parsed scheme, host and port (`null` refused), G3 no Origin passes, G4 no Origin plus `Sec-Fetch-Site: cross-site` refused, and the `x-formpromo-local` header on every changing `/api/` request. Sockets close with 4403.
- `session.py`: T1 the launch token (`FORMPROMO_LAUNCH_TOKEN`, made by `serve` or the desktop shell), popped from the environment at import and kept only as a SHA-256 digest; `POST /api/agent/session` compares digests and sets an HttpOnly, SameSite Strict cookie holding an HMAC (T2, the window). T3 the in-app token (`x-formpromo-inapp`) for agents FormPromo starts itself. T4 the agent key: a fresh token per engine start in `mcp-agent.key` (0600) in the data folder, sent by the relay as `x-formpromo-agent-key`, kept in memory only as a digest, and removed at shutdown only if it is still this run's. Every comparison is constant time.
- `key_guard.py`: deny by default. Every `/api/` request needs T2 except `GET /api/health`, `GET /api/boot` (which tells a caller without T2 only the app, the version and `window: false`) and `POST /api/agent/session`; `/mcp` needs T2, T3 or T4 and refuses with 403 (never 401, which starts an OAuth flow in MCP clients). Websockets keep their own T2 check. It sits inside `LocalGuard`.
- `consent.py`: policy ask, allowed or blocked (`agents.json` in the data folder; `FORMPROMO_AGENTS` forces it). Read-only tools never ask; every other call asks per call with the tool and every argument (secret-named arguments hidden, over 20,000 characters refused), answered deny, once or always for that tool (in memory, any agent, until restart; never keyed on the agent's self-reported name). `gated_action`, the terminal tools and any path outside the granted folders ask every time with deny and once only. A decline holds that tool off for 120 s; the question waits 90 s; no window refuses with "Open FormPromo to approve".
- `tools.py`: `_tool` takes a title and the four hints as required keyword booleans and refuses a missing title, a non-boolean hint, read-only plus destructive, or a required key that is not a property. `bad_args` turns an unknown, missing or wrong-typed argument into a tool error naming what the tool takes. `touched` and `outside` find path arguments (absolute only) outside the granted folders. Pictures from `preview_frame`, `contact_sheet` and `export_film` come back as PNG image content (768 px on the long side, at most eight) beside the text.
- `../routers/agents.py`: the window's routes and socket; every changing route requires T2, so an agent can never answer its own prompt or change the policy.
- `../routers/mcp.py`: `POST /mcp`, JSON-RPC by hand (no SDK), protocol versions 2025-03-26 to 2026-07-28.
- `stdio.py` and `setup/mcp_stdio.py`: the relay; loopback URLs only, offline `ping`, 900 s requests, autostart unless `FORMPROMO_MCP_AUTOSTART=0`.
- `connect.py` and `setup/agents.py`: install for claude, codex, cursor and claude-desktop with backups; `sync` regenerates `references/tools.md` and `references/templates.md` and mirrors skills to `.agents/skills`.
- `workspace.py`: the agent folder (`~/FormPromo/Agent`, `FORMPROMO_AGENT_DIR`), made only when a terminal opens, with `CLAUDE.md` and `AGENTS.md` from `agent/templates/`, the client configs, a `bin/formpromo` shim and the harness skill.
- `terminal.py` and `../routers/terminal.py`: the frozen terminal contract (standard section 5). Opening needs T2; a terminal always starts in the agent folder; every `FORMPROMO_` variable is dropped from the child except the port, data folder, config and roots, and only a window-opened terminal gets the in-app token. MCP `terminal_open` asks every time and makes a terminal owned by that agent; `terminal_send` and `terminal_read` reach only the caller's own.
- `claude_code.py` and `../routers/claude.py`: locating Claude Code, its environment filter, the inline http MCP config with T3, `/api/agent/claude/status` and `/open`, and `./formpromo claude` (Claude Code in the agent folder over the stdio relay, without tokens).

## After a change

Run the family layers (`cd backend && venv/bin/python -m pytest tests -q -p no:cacheprovider`: F1 guard, F2 consent, F3 MCP, F4 versions, F5 boot, F9 strip profiles, and `test_mcp_standard.py` for the MCP standard) and `./formpromo agents sync --check`. The tests are copies of `family_test_templates`; only `conftest.py`'s config block is FormPromo's.

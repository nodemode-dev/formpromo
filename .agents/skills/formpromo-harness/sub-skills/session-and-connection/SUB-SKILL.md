---
name: session-and-connection
description: Connecting to the FormPromo engine, consent and approval, and what each refusal means.
---

# Session and connection

## The engine

`./formpromo run mcp` (`mcp` means the same; the installed app takes `run mcp` too) is the MCP server on stdio, and `./formpromo run mcp --check` prints its version and number of tools. It finds the engine through `FORMPROMO_MCP_URL` (the full address ending in `/mcp`, such as `http://127.0.0.1:8350/mcp`), then the `engine.json` it publishes in its data folder, then port 8350. The lists of tools, resources and prompts answer without an engine; the first tool call starts it headless when nothing answers (`FORMPROMO_MCP_AUTOSTART=0` turns that off). It answers only this computer: requests from web pages, other hosts and foreign origins are refused. `/mcp` also needs the agent key FormPromo writes to `mcp-agent.key` in its data folder at each start (readable only by your user account); the relay sends it on every request, so connect through `./formpromo mcp`, not straight to the HTTP address. `./formpromo doctor` reports what is installed and whether the engine answers.

## Consent

- Read-only tools never ask.
- Changing tools ask on every call in the FormPromo window while the policy is `ask` (the default). The question shows the tool and every argument; the person answers deny, once, or always for that tool, which lasts until FormPromo restarts and covers any outside agent. `allowed` lets every agent change things without asking; `blocked` refuses outside agents. `approval_status` shows the policy and which tools are allowed always.
- Some calls ask every time, whatever the policy, with no always: replacing a user template, importing over one, opening or typing into a terminal, and any call that names a file or folder outside FormPromo's folders (the workspace, the kits, film and deliver roots, Documents, Downloads and the agent folder). Paths must be absolute.
- A call whose arguments are longer than 20,000 characters is refused, because the person could not read it all; split the work.
- "Open FormPromo to approve" means the policy is ask and no window is open to ask in. Ask the person to open FormPromo, or, if they want agents to work without asking, to run `./formpromo agents policy allowed` themselves.
- After a decline, that tool is refused for two minutes. Ask the person in chat what they want instead; do not retry in a loop.
- Agents started from FormPromo's own terminal carry its in-app token and are never asked.

## Terminals

`terminal_open` asks the person every time and opens a shell in FormPromo's agent folder that only you can use: `terminal_send` types into it (`enter` presses return) and `terminal_read` returns its recent output and exit code. Use it for the command line (`formpromo kit check my-app`) and the pipeline scripts; use the MCP tools for kits, templates and builds. `./formpromo claude` starts Claude Code in the agent folder with this server and this skill.

## Setting clients up

`./formpromo agents install` adds the server and this skill to Claude Code, Codex and Cursor for the user account (`claude-desktop` too, by name); `--dry-run` shows what it would change. Config files are backed up before they change, and an invalid one is left alone.

## Hard lessons

- After a decline, ask in chat; a retry loop is refused for two minutes anyway.
- Read-only tools never ask unless they name a path outside FormPromo's folders, so use `template_describe` and `template_check` freely before a changing call.
- After changing skills or tools run `./formpromo agents sync`, then `--check`.

# Agents

FormPromo is built to be driven by agents as well as by hand.

## Connect one

```bash
./formpromo agents install      # the MCP server and the harness skill into Claude Code, Codex, Cursor, Antigravity and Grok Build
./formpromo agents uninstall    # the MCP server out of the same five again; the skill folders stay
./formpromo agents status       # clients found, whether each has the MCP server, the consent policy, skills in step
./formpromo claude              # Claude Code in the agent folder with this server and the skill
```

In this repository `.mcp.json`, `.codex/config.toml` and `.cursor/mcp.json` already run `./formpromo mcp`, which starts the engine headless when nothing answers. Antigravity has no file in the repository: `agents install` adds formpromo to its `~/.gemini/config/mcp_config.json`, keeping the servers already there, and leaves an older `~/.gemini/antigravity-cli/mcp_config.json` alone. The engine also answers MCP over HTTP at `http://127.0.0.1:8350/mcp`.

Grok Build gets a `[mcp_servers.formpromo]` table (`command`, `args = ["mcp"]`, `enabled = true`) in `~/.grok/config.toml` (`%USERPROFILE%\.grok\config.toml` on Windows, `$GROK_HOME/config.toml` when `GROK_HOME` is set). Every other table and comment in the file stays as it was; only that table and its sub-tables are replaced, the file is copied to `config.toml.bak-<time>` first and written in one step, and a file that is not valid TOML, or that names formpromo in a form other than its own table, is left alone with a message. Grok reads the harness skill from `~/.agents/skills`, where Codex, Cursor and Antigravity read it too.

`./formpromo agents install --dry-run` lists what would be written without writing it; name clients to limit it (`claude`, `codex`, `cursor`, `antigravity`, `grok`, `claude-desktop`). `agents uninstall` takes the same names and `--dry-run`.

## Consent

Read-only tools never ask. A changing tool asks in the FormPromo window on each call, showing every argument; the person answers deny, once, or always for that tool until FormPromo restarts (for any agent, never by the name an agent gives itself). Replacing a template, the terminal tools and any path outside FormPromo's folders ask every time. Outside agents reach `/mcp` with the agent key FormPromo writes to `mcp-agent.key` in its data folder at each start; `./formpromo mcp` sends it. `./formpromo agents policy allowed|ask|blocked` sets the policy; ask is the default. With no window open and the policy at ask, an outside agent is told to open FormPromo to approve.

## Skills

| Skill | For |
| --- | --- |
| `formpromo-harness` | Making promos through the MCP tools and the command line |
| `formpromo-skillset` | Changing FormPromo's own code |
| `form-motiongraphic` | Choosing a motion approach and recipe |
| `intro-ai-skillset` | Logo stings, intros, boot and exit animations |
| `ui-ux-icons-skills` | Theme tokens and inline icons |

They live in `.claude/skills`; `./formpromo agents sync` regenerates the harness's tool and template references and mirrors every skill to `.agents/skills`. CI runs `agents sync --check` and fails when they drift from the engine.

## Terminals

The window's Terminal panel opens a shell, Claude Code, Codex, OpenCode, Grok Build, Cursor, Antigravity or Ollama per tab, in the agent folder. Antigravity, Grok Build and OpenCode each start in a folder of their own in FormPromo's data folder, where the tab's `formpromo_tab` server entry is written for as long as the tab is open (Antigravity's `.agents/mcp_config.json`, Grok Build's `.mcp.json`, OpenCode's `opencode.json`). Ollama runs the model chosen for the Ollama provider in Preferences, Providers. On Android, agents run in Termux and the dock's Termux tab starts them. An agent can open its own with `terminal_open`, which asks the person every time. `FORMPROMO_TERMINAL=0` turns terminals off.

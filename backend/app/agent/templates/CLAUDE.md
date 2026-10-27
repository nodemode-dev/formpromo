# FormPromo agent folder

This folder belongs to FormPromo {{VERSION}}. FormPromo makes it for agents started from its Terminal panel and rewrites the files it manages (`CLAUDE.md`, `AGENTS.md`, `.mcp.json`, `.claude/settings.json`, `.codex/config.toml`, `.cursor/mcp.json`); anything else you put here stays.

## How to work

- The `formpromo` MCP server (`{{MCP}}`) is the way to read and change kits, templates and builds. Start with `status`, then get the `workflow` prompt.
- The skill in `.claude/skills/formpromo-harness` says how to make a promo: kits and claims, templates, building, and checking the result.
- Never invent a claim. Every on-screen fact is a claim in the kit with a source; a claim under check builds with a warning the person must clear.
- Replacing a template asks the person every time; say what you are about to replace before you call the tool.
- `formpromo` on this folder's `bin/` runs the command line of the checkout at `{{REPO}}` (`formpromo kit check my-app`, `formpromo build ...`).

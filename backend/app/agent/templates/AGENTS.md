# FormPromo agent folder

This folder belongs to FormPromo {{VERSION}}, for agents started from its Terminal panel (Codex, Cursor and others that read `AGENTS.md`). FormPromo rewrites the files it manages here; anything else you put here stays.

- Use the `formpromo` MCP server (`{{MCP}}`) for kits, templates and builds. Start with `status`, then get the `workflow` prompt.
- The skill in `.agents/skills/formpromo-harness` says how to make a promo.
- Never invent a claim: every on-screen fact is a claim in the kit with a source.
- Replacing a template asks the person every time.
- `bin/formpromo` runs the command line of the checkout at `{{REPO}}`.

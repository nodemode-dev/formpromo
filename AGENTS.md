# formpromo

FormPromo, the Form family's promo app: kits of media, style and sourced claims, templates, promo documents and previews, an engine on this computer and an MCP server over it.

## Making a promo

Use the `formpromo` MCP server's tools guided by the `formpromo-harness` skill in `.agents/skills/formpromo-harness` (its `references/tools.md` lists every tool, `references/templates.md` every built-in template). Start with `status`. The MCP server is configured here in `.codex/config.toml` (Codex) and `.cursor/mcp.json` (Cursor); both run `./formpromo mcp`, which starts the engine when it is not running. From any other folder, `./formpromo agents install` sets Claude Code, Codex and Cursor up for the user account. Without MCP, `./formpromo kit|template|build|render` is the same engine on the command line.

## Intros, stings and the window's look

Two of the owner's design skills ship here too: `.agents/skills/intro-ai-skillset` for logo stings, intros, boot and exit animations (the logo-sting, bumper and end-card templates, and FormPromo's own intro) with its render QA gates, and `.agents/skills/ui-ux-icons-skills` for theme tokens and inline currentColor SVG icons in the window (`frontend/src/ui/icons.ts`, `frontend/src/styles/tokens.css`). Use them alongside `formpromo-skillset` when the work is visual.

## Changing formpromo's code

Read `CLAUDE.md` and `.claude/skills/formpromo-skillset/SKILL.md`, then `backend/HASHOUT_LOG.md` and `pipeline/HASHOUT_LOG.md`. After changing an MCP tool or a built-in template, run `./formpromo agents sync`. Edits are hand-made and surgical, scripts read roots only through `fpconfig.py`, and commits carry one identity, `nodemode-ai <mackin@nodemode.ai>`, with no attribution trailers.

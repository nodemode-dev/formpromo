# formpromo

FormPromo, the Form family's promo app: kits of media, style and sourced claims, templates, promo documents and previews, an engine on this computer and an MCP server over it.

## Making a promo

Use the `formpromo` MCP server's tools guided by the `formpromo-harness` skill in `.agents/skills/formpromo-harness` (its `references/tools.md` lists every tool, `references/templates.md` every built-in template). Start with `status`. The MCP server is configured here in `.codex/config.toml` (Codex) and `.cursor/mcp.json` (Cursor); both run `./formpromo mcp`, which starts the engine when it is not running. The engine also answers MCP over HTTP at http://127.0.0.1:8350/mcp. Antigravity reads `~/.gemini/config/mcp_config.json`. From any other folder, `./formpromo agents install` sets Claude Code, Codex, Cursor, Antigravity and Grok Build up for the user account, including that file. In the window's dock, OpenCode and Ollama open in tabs too; on Android, agents run in Termux and the dock's Termux tab starts them. Without MCP, `./formpromo kit|template|build|render` is the same engine on the command line.

## Intros, stings and the window's look

Two of the owner's design skills ship here too: `.agents/skills/intro-ai-skillset` for logo stings, intros, boot and exit animations (the logo-sting, bumper and end-card templates, and FormPromo's own intro) with its render QA gates, and `.agents/skills/ui-ux-icons-skills` for theme tokens and inline currentColor SVG icons in the window (`frontend/src/ui/icons.ts`, `frontend/src/styles/tokens.css`). Use them alongside `formpromo-skillset` when the work is visual.

`.agents/skills/form-motiongraphic` is the owner's motion-director pack tailored for FormPromo and the Form family: its router sends a motion request to FormPromo first (kits, templates, `./formpromo` commands, the MCP tools, with FormCut, FormVFX and FormEncoder as hosts) and to the two skills above, and its 27 recipe sub-skills each open with an "In FormPromo" section. It carries MIT material pulled from five repositories (lottiefiles/motion-design-skill, howseen-ai/claude-motion-design, Barty-Bart/motion-graphics, charlie947/motion-graphics-skills, haidrrrry/claude-remotion-skill), with the attribution in its `NOTICE`. Use `formpromo-harness` to make, check and deliver a promo, and this pack to choose a motion approach or shape a brief.

## Changing formpromo's code

Read `CLAUDE.md` and `.claude/skills/formpromo-skillset/SKILL.md`, then `backend/HASHOUT_LOG.md` and `pipeline/HASHOUT_LOG.md`. After changing an MCP tool or a built-in template, run `./formpromo agents sync`. Edits are hand-made and surgical, scripts read roots only through `fpconfig.py`, and commits of nodemode-ai's own work carry one identity, `nodemode-ai <mackin@nodemode.ai>`, with no attribution trailers. A contributor, and any chat or agent working for one, commits under the contributor's own name and GitHub email instead, and nobody else's commits are re-authored, re-signed, squashed or rebased.

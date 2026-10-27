---
name: formpromo-harness
description: Makes promo films with FormPromo through its MCP server or the formpromo command line. Use when someone wants a launch film, a feature spotlight, 2-minute master with 67 s and 26 s cutdowns, a social teaser, a beat-synced edit, a logo sting, or any promo of an app or product built from their own images, video, music, style and claims; when they want to create or fill a promo kit, add assets with licences, write sourced claims, pick, duplicate or edit a template, build a promo document, or check what a kit is missing. Also for the recorded-app method behind the formvis films (capture, music beds, the HTML timeline, render and deliver). Triggers on FormPromo, formpromo, promo kit, promo template, launch video, product film, cutdown, sizzle, beat-synced edit, form promo lab.
---

# FormPromo harness

FormPromo turns a kit and a template into a promo. The kit is the person's: their pictures, takes, music, logo, style, and every claim the film may make, each with its source. The template is the arrangement: scenes, the slots they fill from the kit, and how each cut is timed against the music. A build resolves the two into a promo document, which the preview plays and which later becomes a FormCut or FormVFX project.

Reach FormPromo through the `formpromo` MCP server (`./formpromo mcp`; this repository's `.mcp.json`, `.codex/config.toml` and `.cursor/mcp.json` already run it) or the same engine on the command line (`./formpromo kit|template|build|render`). `references/tools.md` lists every tool and `references/templates.md` every built-in template; both are generated, so trust them over memory.

## Routing

| The work | Load |
| --- | --- |
| Anything broad, a new promo, or unsure where to start | `sub-skills/harness-director/SUB-SKILL.md` |
| Making a kit, adding assets, licences, roles, claims, copy, features, style | `sub-skills/kits-and-claims/SUB-SKILL.md` |
| Choosing, reading, duplicating, editing or sharing a template | `sub-skills/templates/SUB-SKILL.md` |
| Building a promo document, reading its shots, staging it for the preview | `sub-skills/building/SUB-SKILL.md` |
| The engine is not answering, consent was refused, which agent is approved | `sub-skills/session-and-connection/SUB-SKILL.md` |
| Checking a result before saying it is done | `sub-skills/verification/SUB-SKILL.md` |
| Planning a recorded-app film the formvis way | `sub-skills/film-director/SUB-SKILL.md` |
| Recording takes of an app, the agent session, stills | `sub-skills/capture/SUB-SKILL.md` |
| Track analysis, beds, markers, cut lengths | `sub-skills/music-sync/SUB-SKILL.md` |
| The HTML timeline, scenes, pacing, zoom panels | `sub-skills/timeline/SUB-SKILL.md` |
| Rendering, encoding, the 30 MB review copy, 4K, sync checks | `sub-skills/render-deliver/SUB-SKILL.md` |
| Swapping the intro picture or another placeholder | `sub-skills/intro-swap/SUB-SKILL.md` |

## Rules that hold everywhere

- Never invent a claim. Every on-screen fact is a claim in the kit with a source; one under check builds with a warning the person must clear, and one marked cut never builds.
- Every asset carries its licence. Ask the person when it is not known; do not write a guess.
- Read before you change: `kit_check`, `template_describe` and `music_beds` are free and never ask the person. Changing tools ask once per agent per session in the FormPromo window, and some ask every time.
- Never claim a visual result you did not look at.

## Lessons from the formvis films

- Deliver the edited film, not the takes. If a plan ends on a question about the edit, make the film anyway.
- Fast-forwarded takes read as jarring. Keep playback near 1.4x at most, cut menu navigation with dissolves, trim the head, hold every result.
- Keep every cut on the music's markers; that sync is what people notice first.
- Measure overlay rectangles from pixels, never from estimates.
- Send each cut as soon as it passes its checks, so the person can redirect early.

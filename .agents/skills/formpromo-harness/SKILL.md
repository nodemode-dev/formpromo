---
name: formpromo-harness
description: Makes promo films with FormPromo through its MCP server or the formpromo command line. Use when someone wants a launch film, a feature spotlight, 2-minute master with 67 s and 26 s cutdowns, a social teaser, a beat-synced edit, a logo sting, or any promo of an app or product built from their own images, video, music, style and claims; when they want to create or fill a promo kit, add assets with licences, write sourced claims, pick, duplicate or edit a template, build a promo document, or check what a kit is missing. Also for brand intake (colours, fonts, never list, reference frames), a brief and beat sheet before a build, a scored review, licence and credits checks, and the recorded-app method behind the formvis films (capture, music beds, the HTML timeline, render and deliver). Triggers on FormPromo, formpromo, promo kit, promo template, launch video, product film, cutdown, sizzle, beat-synced edit, form promo lab.
---

# FormPromo harness

FormPromo turns a kit and a template into a promo. The kit is the person's: their pictures, takes, music, logo, style, and every claim the film may make, each with its source. The template is the arrangement: scenes, the slots they fill from the kit, and how each cut is timed against the music. A build resolves the two into a promo document, which the preview plays and which later becomes a FormCut or FormVFX project.

Reach FormPromo through the `formpromo` MCP server (`./formpromo mcp`; this repository's `.mcp.json`, `.codex/config.toml` and `.cursor/mcp.json` already run it) or the same engine on the command line (`./formpromo kit|template|build|render`). `references/tools.md` lists every tool and `references/templates.md` every built-in template; both are generated, so trust them over memory.

## Never break these

| Severity | Rule |
| --- | --- |
| P0 | Never invent a claim or a number. Every on-screen fact is a claim in the kit with a source |
| P0 | Nothing is built or rendered before the person has said yes to a beat sheet |
| P0 | Never say a film is done until the review ladder is recorded and you looked at the frames |
| P0 | Never describe an unknown or unconfirmed licence as fine; never bundle third-party media |
| P1 | No clicks, ticks or whooshes in any mix; the owner's white cursor stays; deliver one bundle |
| P1 | Never imitate a company's film, logo or look; use generic look names |

## Decision path

A new promo or a vague request: `sub-skills/harness-director/SUB-SKILL.md`, which runs the brief gate. A new brand: brand intake first. A kit that needs filling: kits and claims. A film that looks wrong: `references/motion-troubleshooting.md`. Everything else is in the routing table.

## Routing

| The work | Load |
| --- | --- |
| Anything broad, a new promo, or unsure where to start | `sub-skills/harness-director/SUB-SKILL.md` |
| A new brand, its colours, fonts, never list, reference frames, a site or folder to read | `sub-skills/brand-intake/SUB-SKILL.md` |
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
| FormPromo on Android, the Assistant's provider, starting agents from the dock or Termux, where the menus are | `sub-skills/android-providers-menus/SUB-SKILL.md` |

## Reference pages

| Page | What it holds |
| --- | --- |
| `references/brief-and-ladder.md` | The brief gate, beat sheet, opening exploration, review ladder, scored review, silent test, cutaway plan table |
| `references/motion-troubleshooting.md` | Symptom to fix in FormPromo's levers, the hundredth viewing, named frames |
| `references/motion-choreography.md` | Hero first, stagger orders, counter-motion, depth, three layers |
| `references/pacing.md` | Hook, body, payoff and call to action; stillness; shares |
| `references/typography.md` | Size, figures, emphasis, spacing, colour, safe areas |
| `references/motion-semantics.md` | What each direction and property means |
| `references/asset-handling.md` | Honesty, logos, mixed sources, licences, credits, references, sound |
| `references/tools.md`, `references/templates.md` | Generated lists of every tool and template |
| `evals.json` | The evaluations for this skill: brief gate, claim refusal, lint use, loops, licences, intake |

## Rules that hold everywhere

- Never invent a claim. Every on-screen fact is a claim in the kit with a source; one under check builds with a warning the person must clear, and one marked cut never builds.
- Every asset carries its licence. Ask the person when it is not known; do not write a guess.
- Read before you change: `kit_check`, `template_describe` and `music_beds` are free and never ask the person. Changing tools ask once per agent per session in the FormPromo window, and some ask every time.
- Never claim a visual result you did not look at.
- A licence has a class and a channel. `kit_check` flags clashes and unconfirmed music; every export writes a credits text beside the file.
- Placeholder wording and drafted claims are warnings the person must clear; reference assets are ideas only.

## Hand-off

End every delivery with one short block: what was delivered (the bundle), what was checked (named frames, numbers, the scored review), what was not, and the next step on offer. Two or three alternative scenes the person could swap in come after it, one line each.

## Lessons from the formvis films

- Deliver the edited film, not the takes. If a plan ends on a question about the edit, make the film anyway.
- Fast-forwarded takes read as jarring. Keep playback near 1.4x at most, cut menu navigation with dissolves, trim the head, hold every result.
- Keep every cut on the music's markers; that sync is what people notice first.
- Measure overlay rectangles from pixels, never from estimates.
- Send each cut as soon as it passes its checks, so the person can redirect early.

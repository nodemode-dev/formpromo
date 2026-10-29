---
name: charlie-motion-graphics
description: "Hub for the charlie947 motion-graphics-skills family: fifteen skills for launch-grade social motion built entirely in code, from brand intake and briefs to launch films, explainers, charts, covers and reel export. Holds how the fifteen fit together, the prompt library, the upstream README and images, the skill-pack validator script and the MIT licence. Load when choosing among them or planning a multi-step social motion project."
---

# charlie947 motion-graphics-skills (family hub)

## In FormPromo

- Hub for the charlie947 family. In FormPromo the briefs map onto kits and templates: `launch-video` and `apple-launch-film` to `launch-film`, `animated-chart` and `milestone-reveal` to `stat-reveal` and `milestones-timeline`, `loop-cover` to `hero-loop` and `export_loop`, `reel-export` to `social-teaser` at 9:16 and `encode`, `title-sequence-3d` to `device-turntable` and `logo-sting`.
- Hosts: FormCut (.fc), FormVFX (.fvxproj and its panel) and FormEncoder; drive them with the `formpromo-harness` skill. The README art and demo clips under `assets/readme/` are royalty-free upstream examples (MIT repository) kept by the owner's allowance; they are not FormPromo output.
- Does not apply: HyperFrames and the upstream installer scripts as FormPromo's renderer. Remotion, HyperFrames, After Effects and any hosted service are an outside path, not FormPromo's renderer; use them only when the person asks for that stack, and bring the result back as a take or an asset in the kit.
- Standing rules in FormPromo: no clicks, ticks, whooshes or swishes in a mix (they go only to a muted second audio track); any pointer is the owner's white cursor with drop shadow (`assets/formpromo_cursor.svg`); every claim has a source and sample data is labelled "Illustrative data"; one render or Chromium at a time. Where the text below says otherwise, these win.

Fifteen skills that make launch-grade motion graphics with Claude Code, where every frame is code. They come from charlie947/motion-graphics-skills, and each specialist is its own sub-skill beside this hub.

## How they fit together

`brand-intake` comes first and writes `brand.md` and `MOTION.md` into the user's project. Every other skill in the family reads those two files before it animates anything.

| Stage | Sub-skills |
| --- | --- |
| Set up | `brand-intake` |
| Plan | `motion-brief-writer` (build brief), `motion-prompt-writer` (8-part Claude Motion prompt), `reference-to-motion` (break down a reference into a prompt) |
| Launch | `launch-video`, `apple-launch-film` |
| Explain | `vox-explainer`, `animated-chart`, `milestone-reveal`, `motion-effects` |
| Open | `title-sequence-3d` |
| Compare | `model-showdown` |
| Promote | `newsletter-promo`, `loop-cover`, `reel-export` |

All fifteen share seven house rules, listed in `references/upstream-readme.md` under "House rules every skill follows":
1. **Facts first.** Every on-screen fact comes from a list the user approved.
2. **Their brand.** Colours and fonts come from `brand-intake` or from the user.
3. **Banned defaults.** No typewriter text, glow, bounce, gradients on text, or purple-to-blue backgrounds.
4. **Motion on twos** for a hand-made feel.
5. **The hook** lands in the first three seconds.
6. **Check before export**, one mid-shot frame per shot.
7. **Real assets only.**

## Prompt library

`references/prompts.md` holds the five upstream prompt files verbatim: start-here, briefs, brand-design-system, effects and polish. Use them when the user wants to drive Claude Motion or another tool by prompt rather than have a skill build the piece.

## Files in this hub

- `references/upstream-readme.md`: the repository README, with install notes, the skill map, the "Why do we dream?" brief, per-skill requirements and the house rules.
- `references/prompts.md`: the prompt library.
- `assets/readme/`: `hero-dark.webp`, `hero-light.webp`, `social-preview.webp` and `charlie.webp` (README art, re-encoded from PNG), plus `demo-launch.mp4` and `demo-milestone.mp4` (README GIF demos converted to H.264 at CRF 23).
- `scripts/validate-skills.sh`: the upstream pack validator. It expects the upstream layout, `skills/[name]/SKILL.md` and `prompts/*.md`, and checks frontmatter, folder names, description length and the house style (no em dashes or semicolons in prose). To use it, copy the family into that layout in a working folder: each `sub-skills/[name]/SUB-SKILL.md` becomes `skills/[name]/SKILL.md`. In this pack the god-tier validator covers the same ground.
- `LICENSE`: MIT, Charlie Hills. It applies to the hub and the fifteen specialist sub-skills.

The upstream repo also shipped `downloads/motion-prompt-writer.zip` and `downloads/reference-to-motion.zip`. Both were byte-identical copies of the two skill folders, which are here as sub-skills, so the archives themselves are not carried. `provenance/source-map.md` records the check.

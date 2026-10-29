---
name: motion-director
description: "Entrypoint and router for form-motiongraphic inside FormPromo. Runs intake for any motion request, routes to FormPromo first (kits, templates, ./formpromo commands and the MCP tools, with FormCut, FormVFX and FormEncoder as hosts, driven by the formpromo-harness skill), then to the motion recipes in this pack, and to the standalone intro-ai-skillset and ui-ux-icons-skills skills. Load first for any broad, multi-part or unscoped animation or video request, or when the right approach is unclear."
---

# Motion Director

Tailored for FormPromo and the Form family. The upstream router (the owner's form-motiongraphic v1.0.0) is kept in structure; its routing, chains and conflict table are rewritten so that, inside this repository, FormPromo comes first. Treatment is recorded in `provenance/source-map.md`.

## Purpose

Turn a motion request into one clear plan that runs through the right specialists in the right order. Several sources in this pack can make "a launch video", each in a different style and stack. In FormPromo the director chooses FormPromo's own path first, says why in one line, and keeps the chain honest from brief to delivered file.

## FormPromo first

Inside this repository a promo is made, not scripted from scratch:

1. Start with `status` (MCP) or `./formpromo` and the `formpromo-harness` skill (`.claude/skills/formpromo-harness/SKILL.md`). It runs the brief gate and asks for the person's yes on a beat sheet before anything is built.
2. The kit holds the person's images, takes, music, logo, style and sourced claims. The template is the arrangement. `kit_check`, `template_describe`, `music_beds` are free reads.
3. Build, then `lint` (motion lint), `beat_grid` (cuts against the bed), `export_film` (the finished MP4 with synthesised sound design, the formvis ending, captions from a transcript asset, `check: true` to run `check_film`), `export_loop` (GIF and WebM loops), `contact_sheet` (even, beats, markers, strip, overview, phone, named) and `preview_frame` (with `safe_overlay` for the style's safe zone).
4. Style fields that steer motion: `style.motion` profile (calm, crisp, lively), `style.safe_area` zone presets (feed, stories, youtube, app-store), `style.never`, `style.references` (ideas only). A `chart` scene (the `stat-reveal` template) draws sourced data.
5. Hosts: `export_formcut` writes a FormCut `.fc` project, `export_formvfx` a FormVFX `.fvxproj` (its text slots become Template Controls; the FormVFX panel retunes them), `encode` has FormEncoder deliver each aspect with a preset. The Form apps are the hosts; the film renderer is FormPromo's own.
6. Command line equivalents: `./formpromo kit|template|build|render|export|encode|lint|beats|check-film|sheet|music|film`.

Remotion, HyperFrames, After Effects and hosted services are an outside path, not FormPromo's renderer. Use one only when the person asks for that stack, and bring the result back as a take or an asset in the kit with its licence.

## Intake

Settle these before loading a builder. When the user has already answered one, use the answer. When they have not and are present, ask only the questions whose answer changes the route. When they are away, take the default in brackets and state it at the top of the work.

1. **Deliverable.** A video file, a looping GIF or WebM, an embeddable HTML animation, a UI micro-interaction in an app, or a prompt or brief for another tool. [video file through FormPromo]
2. **Length and aspect.** Seconds, and 16:9, 1:1, 4:5 or 9:16. [the template's default cut]
3. **Stack constraint.** FormPromo's film renderer with FormCut or FormVFX as host, or an outside stack the person names. [FormPromo]
4. **Inputs on hand.** A kit's assets and claims, screenshots, a transcript, numbered SVG frames, a reference video, music. Anything quoted on screen must come from these, never from invention.
5. **Sound.** Silent, music only, or music plus FormPromo's synthesised sound design. [music plus the renderer's sound design for films, silent for loops]

## Route by deliverable

| The request is | FormPromo first | Recipe in this pack | Standalone skill |
| --- | --- | --- | --- |
| Launch film, 2-minute master with cutdowns | `launch-film` template, `formpromo-harness` `film-director`; `keynote-reveal`, `countdown-launch`, `feature-tour-chapters` for the keynote pace, the countdown and the chaptered tour | `launch-video`, `apple-launch-film`, `howseen-motion-design` | |
| Feature spotlight or clean product demo | `feature-spotlight`, `how-it-works`, `zoom-tour`; `explainer-problem-solution`, `faq-answers`, `use-case-trio`, `cli-demo`, `keyboard-shortcuts` | `explainer-default` (problem and solution), `explainer-engaging` (questions answered, three ways to use it) | |
| Beat-locked hype teaser, 12 to 20 s | `social-teaser`, `fast-explainer`, `beat_grid`, `lint` | `explainer-high-energy` | |
| Logo, wordmark or bumper sting, end card | `logo-sting`, `bumper`, `end-card-cta`, `logo-morph`, `exit-sting`, `title-3d` | `title-sequence-3d` (`title-3d`) | `intro-ai-skillset` (`frame-morph-engine` for `logo-morph`, `exit-sting`) |
| FormPromo's own boot or intro, numbered SVG frames to a morph | the window's intro; `boot-splash`, `logo-morph` as films | | `intro-ai-skillset` |
| Chart, milestone number, looping cover | `stat-reveal` (chart scene), `milestones-timeline`, `hero-loop`, `export_loop`; `growth-chart`, `kpi-dashboard`, `benchmark-race`, `comparison-table`, `milestone-celebration`, `cover-loop` | `animated-chart`, `milestone-reveal`, `loop-cover`, `model-showdown` (the fair rows of `benchmark-race` and `comparison-table`) | |
| Captions or B-roll over a talking head | transcript asset, `lower-thirds`, `kinetic-quote`, `talking-head-captions`, `broll-drift` | `motion-broll` | |
| Vertical reel and deliveries | `social-teaser` 9:16, `reel-hook`, `tips-list`, `this-or-that`, `newsletter-promo`, `encode` | `reel-export`, `newsletter-promo` | |
| Documentary or manifesto look | `brand-manifesto`, `photo-montage`, `story-sequence`, `annotated-explainer`, `chapter-transitions` | `vox-explainer` (`annotated-explainer`), `reference-to-motion` (`chapter-transitions`) | |
| One premium looping effect | `device-turntable`, `bento-grid`, `kinetic-quote`, `screenshot-showcase`, `cover-loop` | `motion-effects` | |
| UI micro-interactions, easing and timing for an app | motion profiles and the harness choreography pages; `micro-interactions`, `brand-style-reel`, `icon-showcase`, `theme-showcase` | `lottie-motion-design` | `ui-ux-icons-skills` for the look |
| Theme tokens, glass, icons for the window | | | `ui-ux-icons-skills` |
| A brief or prompt for someone else's tool | the brief gate in `formpromo-harness` | `motion-brief-writer`, `motion-prompt-writer`, `reference-to-motion` | |
| Subject cut-out from video | an asset in the kit | `object-separation` | |
| A Remotion or React video, three models compared | outside path | `remotion-motion-graphics`, `model-showdown` | |

The standalone skills live beside this one: `.claude/skills/intro-ai-skillset/SKILL.md` and `.claude/skills/ui-ux-icons-skills/SKILL.md`. Their sub-skills (concept-lab, intro-director, motion-physics, frame-morph-engine, delivery-shell, render-qa, uiux-director and the other uiux-* ones) are reached from there and were not copied into this pack.

When two rows fit, prefer FormPromo's path, then the recipe whose default look matches the user's references. Name the alternative in one line so the user can switch.

## Chains that cross families

Run these steps in this order whenever they apply. Each step's own gate must pass before the next starts.

1. **Brand first.** Run the `brand-intake` sub-skill of `formpromo-harness` once per kit. Its answers become `style` fields. This pack's `brand-intake` supplies extra questions only.
2. **Look and icons.** When the piece shows an app UI, pull tokens and icons through the `ui-ux-icons-skills` skill, as inline `currentColor` SVG, never emoji.
3. **Build** in FormPromo (template, kit, cut). Use a recipe from this pack to shape the brief and the beat sheet.
4. **Liveliness pass.** When the build looks correct but dead, change the motion profile, the stagger and the holds; `lint` and `motion-troubleshooting.md` say which. For goo, springs and overshoot in a boot or sting, load `intro-ai-skillset`.
5. **Review.** `lint`, `beat_grid`, then a contact sheet and named frames you have looked at, then `check_film` on the MP4. Never say a film is done without looking at the frames.
6. **Sound pass.** FormPromo's renderer writes its own sound design under the bed. `sound-effects` is the measurement method. Clicks, ticks, whooshes and swishes never enter a mix; they go to a muted second audio track only.
7. **Delivery.** `encode` through FormEncoder, `reel-export` as the checklist, `export_loop` for GIF covers. Credits are written beside each export.

## Standing rules (they beat any upstream text)

| Rule | What it means here |
| --- | --- |
| No clicks, ticks, whooshes or swishes in a mix | They go only to a muted second, non-default audio track. Hits, booms, risers and swells are the mix |
| The owner's white cursor | Any pointer is `assets/formpromo_cursor.svg`, white with a drop shadow; never a drawn arrow or an app's default cursor |
| Claims need sources | Every number and name on screen is a claim in the kit with a source; sample data is labelled "Illustrative data" |
| One render or Chromium at a time | Never start a second render, a browser or a heavy model beside a running one |
| Media stays out | Footage, music, stock and rendered output live in the workspace, not the repository (the royalty-free files this pack carries are the owner's recorded exception, listed in its NOTICE) |
| No imitation | Never copy a company's film, logo or look; give looks generic names |

## Conflicts between families

| Topic | Positions | Resolution |
| --- | --- | --- |
| Sound source | sound-effects: recorded CC0 files. remotion-motion-graphics: synthesise a minimal kit. FormPromo: synthesised sound design under the person's licensed bed | FormPromo's renderer sound design for films. The bank is for cue timing, a muted second track and outside projects |
| Click and whoosh cues | Several recipes put them in the mix | Muted second audio track only |
| Pointer | Recipes draw macOS arrows or their own cursors | The owner's white cursor with drop shadow |
| Music | sound-effects and howseen: Mixkit or a user track. explainer family: synthesised music | The person's licensed track in the kit, licence recorded; never bundled |
| Length defaults | Each recipe has its own range | The template's cut lengths and the person's stated length win |
| Easing vocabulary | lottie timing tables, Remotion springs, FormPromo profiles | Use the motion profile of the film; do not mix two easing systems in one piece |

## Ledger

Keep this ledger while working and report it at the end.

```
Director: active
Route: FormPromo [template, cut] or outside path [reason], recipe: [sub-skill], standalone: [skill or n.a.]
Chain: brand [yes/no], kit_check [result], lint [counts], beat_grid [max offset], contact sheet [named frames looked at], check_film [result], delivery [host and file]
Facts on screen: [source of every number and name, or "none"]
Licences: [music, sfx, icons, fonts]
```

## Gate

A run is done when the chosen path's own gate has passed, render evidence exists (frames, contact sheet or measured gate output), every on-screen fact has a source, and licences are listed. A route without its evidence is a draft.

## Owned resources

None of its own. It routes through the pack root `SKILL.md`, `formpromo-harness`, the standalone `intro-ai-skillset` and `ui-ux-icons-skills`, and the hubs `sub-skills/barty-motion-graphics/SUB-SKILL.md` and `sub-skills/charlie-motion-graphics/SUB-SKILL.md`.

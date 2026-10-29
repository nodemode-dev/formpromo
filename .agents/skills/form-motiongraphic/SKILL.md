---
name: form-motiongraphic
description: "Use when someone wants any animated piece in FormPromo or the Form family: a launch film, explainer, teaser, reel, B-roll, animated chart, looping cover, milestone clip, kinetic type or a sound pass. Motion-director router for FormPromo, tailored from the owner's form-motiongraphic: routes to FormPromo first (kits, templates, ./formpromo commands and MCP tools, with FormCut, FormVFX and FormEncoder as hosts, driven by formpromo-harness), then to 27 recipe sub-skills from five MIT repositories (lottiefiles, howseen-ai, Barty-Bart, charlie947, haidrrrry), and to the standalone intro-ai-skillset and ui-ux-icons-skills skills. Carries upstream attribution and a NOTICE."
license: "Pack assembly by the owner, GPL-3.0-only. The five source repositories are MIT, each LICENSE beside its sub-skill, with attribution in NOTICE. Bundled sound effects CC0, fonts SIL OFL 1.1."
metadata:
  version: "1.0.0-formpromo"
  sources: "5 MIT repositories, 2 owner skills routed"
  sub-skills: "27"
---

# form-motiongraphic (FormPromo edition)

The owner's motion pack, tailored for FormPromo and the other Form family apps. A router (`motion-director`) sits in front of 27 recipe sub-skills. Inside this repository it routes to FormPromo first: a kit, a template, `./formpromo` commands and the MCP tools, with FormCut (`.fc` projects), FormVFX (`.fvxproj` projects and its panel) and FormEncoder deliveries as the hosts, driven by the `formpromo-harness` skill. The recipes are ideas and briefs to shape a FormPromo build; Remotion, HyperFrames, After Effects and hosted services are an outside path, not FormPromo's renderer.

Use `formpromo-harness` to make, check and deliver a promo. Use this pack when the question is which motion approach fits, when a recipe's pacing, beats or structure should shape the brief, or when a film looks flat and needs a motion direction. Intros, boot animations and logo stings are the standalone `intro-ai-skillset` skill; theme tokens and icons are the standalone `ui-ux-icons-skills` skill. Neither is copied into this pack.

## Sources and attribution

Five of the sources are open-source repositories under the MIT licence. They were pulled into this pack and tailored for FormPromo; their copyright holders keep their notices. Each repository's `LICENSE` file ships unchanged beside its sub-skill, and `NOTICE` lists the copyright lines and what was changed.

| Source | URL | Commit | Licence holder | Sub-skills here |
| --- | --- | --- | --- | --- |
| lottiefiles/motion-design-skill | https://github.com/lottiefiles/motion-design-skill | `f9a8a041b851` (2026-05-18) | MIT, Copyright (c) 2025 LottieFiles | `lottie-motion-design` |
| howseen-ai/claude-motion-design | https://github.com/howseen-ai/claude-motion-design | `3d90d349ef3f` (2026-10-02) | MIT, Copyright (c) 2026 Howseen AI (Raphaël Aubry) | `howseen-motion-design` |
| Barty-Bart/motion-graphics | https://github.com/Barty-Bart/motion-graphics | `3d83d987d658` (2026-10-13) | MIT, Copyright (c) 2026 Bart | `barty-motion-graphics`, `explainer-default`, `explainer-engaging`, `explainer-high-energy`, `motion-broll`, `object-separation`, `sound-effects` |
| charlie947/motion-graphics-skills | https://github.com/charlie947/motion-graphics-skills | `229022ebca76` (2026-10-11) | MIT, Copyright (c) 2026 Charlie Hills | `charlie-motion-graphics`, `brand-intake`, `motion-brief-writer`, `motion-prompt-writer`, `reference-to-motion`, `motion-effects`, `launch-video`, `apple-launch-film`, `vox-explainer`, `animated-chart`, `milestone-reveal`, `title-sequence-3d`, `model-showdown`, `newsletter-promo`, `loop-cover`, `reel-export` |
| haidrrrry/claude-remotion-skill | https://github.com/haidrrrry/claude-remotion-skill | `1dcbe5e3fc6c` (2026-08-12) | MIT, Copyright (c) 2025 haidrrrry | `remotion-motion-graphics` |

The two owner sources, `intro-ai-skillset` and `ui-ux-icons-skills`, are not repeated here; they are the standalone skills beside this one. Sound effects in the bank are CC0 (Kenney, Freesound uploaders, each credited in `sub-skills/sound-effects/sfx/manifest.json` and `references/sfx-library.md`). Geist fonts are SIL OFL 1.1 (Vercel, in collaboration with basement.studio). Where each file came from and how it was treated is in `provenance/source-map.md`.

## Layout

```
form-motiongraphic/
  SKILL.md                      you are here, the router's table
  NOTICE                        attribution: sources, copyright lines, what was changed, media licences
  provenance/source-map.md      every upstream file, where it went, the treatment, licences, commits
  evals/evals.json              routing and standing-rule evaluations
  scripts/unbundle.py           restores the *.bundle.txt example bundles with sha256 checks
  assets/snippets/              markup-shaped code blocks moved out of Markdown
  sub-skills/                   27 sub-skills, one folder each with a SUB-SKILL.md
```

| Family | Hub or entry | Members |
| --- | --- | --- |
| Router | `motion-director` | routes FormPromo first, then every family below |
| UI motion principles (lottiefiles) | `lottie-motion-design` | single sub-skill |
| HTML motion film pipeline (howseen) | `howseen-motion-design` | single sub-skill with scripts, remake pipeline and a worked film |
| Product videos, B-roll and sound (Barty-Bart) | `barty-motion-graphics` | `explainer-default`, `explainer-engaging`, `explainer-high-energy`, `motion-broll`, `object-separation`, `sound-effects` |
| Launch-grade social motion (charlie947) | `charlie-motion-graphics`, entry `brand-intake` | `motion-brief-writer`, `motion-prompt-writer`, `reference-to-motion`, `motion-effects`, `launch-video`, `apple-launch-film`, `vox-explainer`, `animated-chart`, `milestone-reveal`, `title-sequence-3d`, `model-showdown`, `newsletter-promo`, `loop-cover`, `reel-export` |
| Remotion video (haidrrrry) | `remotion-motion-graphics` | single sub-skill, an outside path |

## Path convention

A path written inside a `SUB-SKILL.md` resolves inside that sub-skill's own folder first. If that folder has no such path, it resolves at the pack root. `sub-skills/[name]/...` always resolves from the pack root. `[skill]`, `[pack-root]` and `$SKILL` in upstream commands mean the folder of the sub-skill being followed, or the pack root when the command names a pack-root path.

## Routing: which sub-skill to load

For anything broad, multi-part or unscoped, load `sub-skills/motion-director/SUB-SKILL.md` first. Every upstream-derived sub-skill opens with an "In FormPromo" section: which template, scene type, kit field or command it maps to, which Form app hosts it, and what does not apply.

| If the request is about | FormPromo first | Load |
| --- | --- | --- |
| Anything broad, several deliverables, or which approach to use | `status`, `formpromo-harness` | `motion-director` |
| A launch film, 2-minute master with cutdowns | `launch-film`, `keynote-reveal`, `countdown-launch`, `feature-tour-chapters` | `launch-video`, `apple-launch-film`, `howseen-motion-design` |
| A clean product demo, one-take story or hype teaser | `feature-spotlight`, `zoom-tour`, `social-teaser`, `explainer-problem-solution`, `faq-answers`, `use-case-trio`, `fast-explainer` | `explainer-default`, `explainer-engaging`, `explainer-high-energy` |
| Logo, wordmark or boot animation, sting, bumper, end card | `logo-sting`, `bumper`, `end-card-cta`, `logo-morph`, `boot-splash`, `exit-sting` | the standalone `intro-ai-skillset` skill (`frame-morph-engine` for `logo-morph`) |
| UI micro-interactions, easing and timing | motion profiles, `micro-interactions`, `theme-showcase`, `icon-showcase` | `lottie-motion-design` |
| A chart, milestone number or looping cover | `stat-reveal`, `hero-loop`, `export_loop`, `growth-chart`, `kpi-dashboard`, `benchmark-race`, `comparison-table`, `milestone-celebration`, `cover-loop` | `animated-chart`, `milestone-reveal`, `loop-cover` |
| B-roll or captions over a talking head | transcript asset, `lower-thirds`, `talking-head-captions`, `broll-drift` | `motion-broll` |
| A measured sound pass | the renderer's muted second track | `sound-effects` |
| Brand setup, a brief, a prompt, a reference breakdown | `brand-intake`, the brief gate | `brand-intake`, `motion-brief-writer`, `motion-prompt-writer`, `reference-to-motion` |
| A 9:16 reel or newsletter clip | `social-teaser`, `reel-hook`, `tips-list`, `this-or-that`, `newsletter-promo`, `encode` | `reel-export`, `newsletter-promo` |
| A premium looping effect, a 3D title, a documentary look | `device-turntable`, `logo-sting`, `brand-manifesto`, `title-3d`, `annotated-explainer`, `screenshot-showcase`, `chapter-transitions` | `motion-effects`, `title-sequence-3d`, `vox-explainer` |
| A subject cut-out, three models compared, Remotion | an asset in the kit, outside paths | `object-separation`, `model-showdown`, `remotion-motion-graphics` |
| Theme tokens, glass, icons | | the standalone `ui-ux-icons-skills` skill |

A hub sub-skill (`barty-motion-graphics`, `charlie-motion-graphics`) holds its source's own overview, house rules, demos and upstream docs. Load a hub when you need that family's whole doctrine, its demos, or its upstream documentation.

## Shared tooling

| Tool | Purpose |
| --- | --- |
| `scripts/unbundle.py` | Restores any `*.bundle.txt` into a writable folder with sha256 checks. `--list` shows the files, `--check` verifies only, `--only` restores a subset. |
| `sub-skills/sound-effects/scripts/restore_sfx.py` | Restores the 109 bundled sound files from `sfx/sfx-bank.ogg`, byte for byte, plus `manifest.json`. |

The skill folder is read-only on most surfaces. Restore bundles and banks into a working folder such as `./work/`, never into the pack. Run one render or Chromium at a time.

## What the pack carries

- **Text bundles.** The Remotion example project, the motion-broll example clips, and the howseen remake pipeline and worked film are plain-text bundles. Every file sits verbatim between a header and an end line, so you can read or grep a bundle directly.
- **Sound bank.** The 109 CC0 sound effects are one chained Ogg file with a byte-offset index, kept by the owner's allowance as royalty-free material.
- **Media.** Upstream demo clips (MP4), README art (WebP) and the Geist fonts are kept by the same allowance as royalty-free references that the sub-skills read; their licences are in `NOTICE`. FormPromo's own rule still holds for everything else: footage, music, stock and rendered output never enter the tree.
- **Markup.** Code blocks that carried HTML or JSX live in snippet files (`assets/snippets/markup-snippets.html`, `sub-skills/remotion-motion-graphics/assets/motion-patterns.snippets.tsx`), and each Markdown file names the snippet where the block used to be.

## Rules that hold across every family

1. **Render and look before claiming.** Never report motion as smooth, synced or on-brand without a render, a contact sheet or a measured gate. In FormPromo that is `contact_sheet`, `preview_frame`, `lint`, `beat_grid` and `check_film`.
2. **Real facts only.** Numbers, names, logos and claims come from the user or a cited source and live in the kit as claims. Placeholder or sample data is labelled "Illustrative data".
3. **Deterministic time for anything exported.** A piece rendered to video or GIF is a function of frame or seek time, never wall-clock.
4. **Licences travel.** Every sound, track, icon set and vendored file keeps its licence, and the credits are written beside each export.
5. **FormPromo's standing rules win.** No clicks, ticks, whooshes or swishes in a mix (they go only to a muted second audio track); any pointer is the owner's white cursor with drop shadow (`assets/formpromo_cursor.svg`); one render or Chromium at a time. Where a recipe says otherwise, these apply.
6. **The family's own house rules win inside that family**, unless they contradict rule 5. `motion-director` names conflicts when it chains families.

## Evaluations

`evals/evals.json` holds routing and standing-rule evaluations and trigger tests.

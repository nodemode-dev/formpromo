---
name: barty-motion-graphics
description: "Hub for the Barty-Bart motion-graphics family: six video skills that render product explainers, talking-head B-roll, SAM 2 subject cut-outs and a measured sound pass from code to MP4. Holds the family overview, the upstream README and per-skill READMEs, the seven demo videos and the MIT licence. Load when choosing between the six, when you need their shared setup, or to show what each produces."
---

# Barty-Bart motion-graphics (family hub)

## In FormPromo

- Hub for the Barty-Bart family. In FormPromo each member is a recipe to read, not a renderer: `explainer-default` maps to `feature-spotlight` and `how-it-works`, `explainer-engaging` to `zoom-tour`, `explainer-high-energy` to `social-teaser`, `motion-broll` to `lower-thirds` and the caption pass, `sound-effects` to the muted second track only.
- Hosts: the film renderer for the finished MP4, FormCut or FormVFX for the editable project, FormEncoder for deliveries. Drive them with the `formpromo-harness` skill.
- The demo clips under `assets/demos/` are royalty-free upstream examples (MIT repository) kept here by the owner's allowance as references to watch; they are not FormPromo output.
- Standing rules in FormPromo: no clicks, ticks, whooshes or swishes in a mix (they go only to a muted second audio track); any pointer is the owner's white cursor with drop shadow (`assets/formpromo_cursor.svg`); every claim has a source and sample data is labelled "Illustrative data"; one render or Chromium at a time. Where the text below says otherwise, these win.

Free video-editing skills for Claude Code from Barty-Bart/motion-graphics. Each skill does one job and renders from code to MP4. The six specialists live beside this hub as their own sub-skills.

| Sub-skill | What it makes | Demo |
| --- | --- | --- |
| `explainer-default` | A clean 45 to 90 s product demo: the product UI rebuilt and filmed up close while it is used | `assets/demos/explainer-default.mp4` |
| `explainer-engaging` | A 10 to 30 s one-take story: one hero element travels the product workflow, then the camera pulls out | `assets/demos/explainer-engaging.mp4` |
| `explainer-high-energy` | A 12 to 20 s beat-locked hype promo with kinetic type and a HUD frame | `assets/demos/explainer-high-energy.mp4` |
| `motion-broll` | Motion-graphic B-roll timed to a speaker's words, one morphing shape, preview and compare pages | `assets/demos/demo-panel.mp4`, `assets/demos/demo-cutaway.mp4` |
| `object-separation` | A person, product or hand separated from the background with SAM 2 on the user's machine, plus masks | `assets/demos/object-separation.mp4` |
| `sound-effects` | A measured sound pass: cue list, beat grid, one real effect per cue, mix to -16 LUFS, proof report | `assets/demos/sound-effects.mp4` |

The demos are the upstream README GIFs converted to H.264 MP4 at CRF 23 so the pack stays inside its size and media budgets. Every frame is kept, and the frame counts match the GIFs. They show the target quality bar for each skill. To see one, extract a few frames, for example `ffmpeg -i assets/demos/explainer-default.mp4 -vf fps=1 work/frames/%03d.png`.

## How the six fit together

- The three explainers are alternatives for a product video. Pick by length and feel: clean and calm, one-take story, or hype.
- `motion-broll` is for existing talking-head footage, not for product-only videos.
- `object-separation` feeds compositing: cut the subject out, then place motion behind or around them.
- `sound-effects` runs last on any of them, and also on videos from other families in this pack (Remotion, HyperFrames, GSAP, howseen films). It ships its 109-file library as a byte-exact bank. Run `sub-skills/sound-effects/scripts/restore_sfx.py` once per project.

## Shared setup

The explainers and `motion-broll` render HTML with Node and Playwright Chromium, and finish with ffmpeg. `object-separation` and `sound-effects` use Python virtual environments created on first run, as each sub-skill describes. Work in the user's project folder, never in the skill folder, which is read-only on most surfaces.

## Files in this hub

- `references/upstream-readme.md`: the repository README and all six per-skill READMEs, merged verbatim, one section each.
- `assets/demos/`: `explainer-default.mp4`, `explainer-engaging.mp4`, `explainer-high-energy.mp4`, `demo-panel.mp4`, `demo-cutaway.mp4`, `object-separation.mp4`, `sound-effects.mp4`.
- `LICENSE`: MIT, Barty-Bart. It applies to the hub and to the six specialist sub-skills. The sound files carry their own licences, listed in `sub-skills/sound-effects/references/sfx-library.md` and in `sfx/manifest.json`.

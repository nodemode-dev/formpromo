---
name: intro-ai-skillset
description: "Design and build intro, boot, splash, loading and exit animations for any app, site, repo, game or product, delivered as a self-contained HTML file, a Lottie, or rendered frames. Use whenever someone wants a logo, icon or wordmark animated, an SVG or a set of exported cels turned into real motion, a startup or launch screen, a preloader or loading bar, an outro or shutdown sequence, or a skip-able boot splash. Covers concept ideation that deliberately searches outside the bundled demos, vector frame-to-frame morphing with tracking and correspondence, metaball and gooey topology changes, the motion physics that separate alive from merely correct (stagger, squash, anticipation, overshoot, event dwell), deterministic headless render QA proving no popped frames and exact duration, and a themeable embed shell driven by currentColor with reduced-motion and host handoff. Trigger on animate my logo, intro animation, boot screen, splash, loader, morph these frames, lottie."
compatibility: "Python 3 with Playwright plus a Chromium build for deterministic render QA, and ffmpeg for preview encodes. Pillow and numpy are used by the QA gates. The morph pipeline is standard library only. Delivered animations run in any modern browser with no build step and no framework."
license: GPL-3.0-only
metadata:
  pack-version: "1.0.0"
---

# Intro AI Skillset

Build the animation that plays before the product does. Intros, boot splashes,
loaders, logo reveals, outros and shutdown sequences, for an app, a site, a repo,
a game, a desktop build or a deck.

Two premises run through the whole pack.

**An intro is a program, not a video.** Every visual state is a pure function of
one number, the frame index or the animation's own clock, never a wall clock and
never accumulated state. That is what makes a render exact, a QA gate meaningful,
and a companion element such as a loading bar stay locked to the artwork instead
of drifting away from it.

**Correct is not the same as alive.** The characteristic failure of a model
building an intro is a technically flawless interpolation that a designer calls
boring within one second of watching it. Correct interpolation is the floor, not
the deliverable. What separates the two is documented in `motion-physics`, and it
is the single highest-value part of this pack.

## How this pack is laid out

```
intro-ai-skillset/
  SKILL.md                    you are here, master orchestrator
  evals.json                  behavioural evaluations for this pack
  references/                 shared rulebooks, loaded per the routing table
  scripts/                    the pipeline and the gates
  assets/                     copy-ready templates and brief forms
  reference/                  the looking library, as browsable embedded catalogs
  sub-skills/                 6 specialists, each with its own SUB-SKILL.md
    intro-director/           entrypoint, brief, deliverable choice, ledgers
    concept-lab/              divergent ideation and the escape from the corpus
    frame-morph-engine/       supplied cels or SVGs turned into continuous motion
    motion-physics/           the aliveness layer, including metaballs and goo
    render-qa/                deterministic render and the automated gates
    delivery-shell/           the embeddable artifact, theming and host handoff
```

Each sub-skill folder is self-contained. When a `SUB-SKILL.md` names
`references/[file].md` or `checklists/[file].md`, that path resolves inside that
sub-skill's own folder. Paths written from the pack root, such as
`scripts/qa_motion.py`, resolve at the root.

## Routing: which sub-skill to load

Start with `sub-skills/intro-director/SUB-SKILL.md` for anything broad or
unscoped. It owns the brief and pulls the others in. Load a specialist directly
only for a narrow, self-contained question.

| If the request is about | Load this sub-skill |
| --- | --- |
| Making an intro, boot, splash, loader or outro, or anything unscoped | `intro-director` |
| What the animation should actually be, ideas, direction, a concept that is not a copy of the demos | `concept-lab` |
| A user saying the result is boring, generic, safe, or that it looks like every other logo reveal | `concept-lab`, then `motion-physics` |
| Supplied frames, cels, exported SVGs or a multi-state logo that must become one continuous animation | `frame-morph-engine` |
| Choppy, jerky, stuttering, popping, or motion that collapses through itself | `frame-morph-engine`, then `render-qa` |
| Easing, timing, stagger, weight, squash, anticipation, overshoot, secondary motion | `motion-physics` |
| Metaballs, gooey merges, liquid fills, blobs splitting or fusing | `motion-physics` |
| Proving the animation is smooth, exact in duration, loop-clean, or faithful to the source | `render-qa` |
| The output file, embedding, theming, currentColor, reduced motion, skip buttons, one file or several | `delivery-shell` |

## The eight laws

These are the compressed lessons of building this kind of work and getting it
wrong first. Each names a real failure, because a rule whose failure mode is
stated generalizes past the case that produced it.

1. **Concept before craft, and the concept has to escape the corpus.** The demos
   in this pack are two solutions to two specific briefs, not a house style.
   Reaching for a bundled pattern because it is bundled is this pack's own worst
   failure mode. `concept-lab` exists to force divergence before convergence, and
   its gate rejects a slate where every candidate could have been guessed from
   the reference corpus.
2. **Supplied frames are a skeleton, not a flipbook.** When someone hands over
   numbered cels they are showing the shape of the idea, not asking for a
   slideshow. Cross-fading between them, or holding each and cutting, reads as
   stop motion. Build continuous correspondence and morph instead. See
   `frame-morph-engine`.
3. **Never change what was not asked for.** Palettes, gradients, stroke weights,
   proportions and glyph shapes belong to the person who made them. When source
   artwork comes out altered, treat it as a bug in the pipeline and go find it,
   rather than as a style improvement. A real instance: a gradient that inherited
   its transform through a linked parent looked like a deliberate recolour and
   was in fact a parser dropping an attribute.
4. **Alive beats correct.** Smooth interpolation between correct poses is boring,
   and a designer will say so out loud. Weight, stagger, anticipation, overshoot,
   settle and secondary motion are not decoration. They are the difference
   between an asset and an animation.
5. **Time is spent where change happens.** Dividing the runtime evenly across the
   supplied keys produces lurching, because supplied keys are never evenly spaced
   in geometry. Allocate time by how much actually changes, then add dwell on the
   moments that carry the idea. A structural event that flashes past in three
   frames may as well not exist.
6. **Everything is a function of the frame index.** No wall clock, no accumulated
   state, no drift. Companion elements such as a loading bar, a percentage, a
   caret or a status readout derive from the animation's own current frame. That
   is what keeps a bar reaching one hundred percent at the exact frame the artwork
   settles, on every machine, every time.
7. **Prove it with a render, not a claim.** Never describe an animation as smooth
   without having stepped it frame by frame and measured it. `render-qa` supplies
   the gates: single-frame pop detection, a velocity profile, loop closure,
   duration exactness, and fidelity against the source artwork in pixels.
8. **The deliverable ships into someone else's app.** It will be embedded,
   themed, possibly recoloured by a host controller, and watched by someone who
   has seen it forty times already. Theming, reduced motion, a skip path and a
   defined end state are part of the work, not polish. See `delivery-shell`.

## Shared tooling

Run from the pack root. All scripts are dependency-light: the morph pipeline is
standard library only, the renderer needs Playwright with Chromium, and the QA
gates need Pillow and numpy.

| Script | Purpose |
| --- | --- |
| `scripts/inventory_assets.py` | Classifies whatever the user handed over, reports frame sets, artwork, palettes and canvas sizes, and says which build paths are reachable. |
| `scripts/svg_frames.py` | SVG reader used by the morph pipeline: path data to cubic segments, transform resolution, and gradient resolution that follows linked parents correctly. |
| `scripts/vector_morph.py` | Frame-set to Lottie morph builder: element tracking, correspondence, rigid decomposition, distance-based retiming, keyframe emission. |
| `scripts/render_frames.py` | Deterministic stepper. Walks an HTML page or a Lottie frame by frame in headless Chromium and writes a numbered image sequence. |
| `scripts/qa_motion.py` | The gates. Pop detection, velocity profile, loop closure, duration check, source fidelity, and contact sheets. |
| `scripts/extract_reference.py` | Unpacks any image embedded in the reference catalogs back to a real file, for when a sheet needs looking at full size. |
| `scripts/build_catalog.py` | Rebuilds the reference catalogs from sheet folders. Only needed when the library itself changes. |

Typical sequence for a supplied frame set:

```bash
python3 scripts/inventory_assets.py ./incoming
python3 scripts/vector_morph.py ./incoming/frames --out ./work/icon.json
python3 scripts/render_frames.py ./work/icon.json --out ./work/pv
python3 scripts/qa_motion.py ./work/pv --expect-frames 234
```

## Shared references

- `references/technique-catalog.md` the fourteen archetypes an intro can belong
  to, derived from frame-level analysis of a hundred and two reference
  animations. Read during ideation, not during implementation.
- `references/motion-defaults.md` the measured numbers: durations by archetype,
  frame rates, stagger, easing curves, the three-beat split, and motion energy by
  brand register. Read when a craft parameter needs a defensible starting value.
- `references/reference-corpus.md` what the two bundled demo builds actually are,
  which of their decisions are principles worth reusing, and which are specific
  to their brief and must not be carried forward.
- `references/failure-modes.md` the catalogue of defects this pack has already
  paid for, each with symptom, cause and fix. Read before debugging anything,
  because the answer is often already there.
- `reference/INDEX.md` the looking library. Seven finished builds at full fidelity
  with their source artwork, plus a hundred and two catalogued reference
  animations as browsable HTML catalogs starting at
  `reference/catalog/index.html`. Each archetype appears twice, as an animated
  grid for feel and a filmstrip for structure, with per-sample measurements
  beside them. Open these during ideation, the way an illustrator opens a
  reference folder.

## Assets

- `assets/themed-shell.html` a working delivery shell: theme tokens driven by one
  inherited colour, a frame-locked status readout and progress bar, reduced
  motion handling, in and out fades, and a defined end state. Start most browser
  deliverables by copying this.
- `assets/metaball-fill-boot.html` a working second pattern that shares nothing
  with the first: liquid blobs that fly in, merge under a goo filter and fill a
  wordmark through a clip path. Present so the pack never reads as one house
  style.
- `assets/BRIEF.template.md` the brief form the director fills in.
- `assets/CONCEPTS.template.md` the concept slate form the concept lab fills in.

## What this pack will not do

State these plainly rather than working around them.

- **It does not invent brand assets.** With no logo, icon, wordmark or colour,
  ask for one or animate type. Do not draw a logo and present it as theirs.
- **It does not generate audio.** An intro may be scored, but the track is
  supplied and licensed by the user.
- **It does not ship an animation it has not rendered.** An unrendered
  deliverable is a draft, however confident the prose around it.
- **It does not carry a bundled pattern into a brief that did not ask for it.**
  The demos are reference, and reference is the thing you deliberately move away
  from.

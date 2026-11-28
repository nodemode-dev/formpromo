# Reference Index

Five finished builds, the owner's own liquid fill boot splashes. Open them for a
complete worked example, then build something that is not any of them.

## Contents

- How the pages are packaged, and why
- The catalog pages
- The archetypes, by how the mark arrives
- Own work, the finished builds
- The continuous vector morph, with no bundled build
- Pulling an asset back out
- What reference is not

## How the pages are packaged, and why

The poster frames on the catalog page are embedded as data URIs rather than
sitting beside it as files. That is a budget decision with a real consequence:
media inside a skill counts against a sixty-seven file ceiling and consumes the
conversation's upload slots, while HTML counts only against the two hundred file
limit. Embedding keeps the media count at zero, so all sixty-seven slots stay
free for the user's own artwork and for the outputs of the work.

## The catalog pages

| Page | Holds | Open it when |
| --- | --- | --- |
| `reference/catalog/index.html` | Overview and a link to the builds | Starting from the browser |
| `reference/catalog/own-work.html` | The five finished builds, with posters and links | Looking for a complete worked example |

## The archetypes, by how the mark arrives

The pack bundles no third-party samples. Each archetype is described in
`references/technique-catalog.md`: what it suits, where its beats fall, how it is
built, and the detail that decides it. Use this grouping to pick which entries to
read during ideation.

| The mark arrives by | Archetypes to read | Worked example in own work |
| --- | --- | --- |
| Being drawn, painted or transformed | Stroke draw, brush ink, logo morph | none bundled; the continuous vector morph is described below and in `frame-morph-engine` |
| Parts converging | Particle assembly, geometric assembly, isometric 3D | none |
| A substance or a force | Liquid morph, energy burst, glitch datamosh, shard transition | The five liquid fill boots (metaball fill through a clip path) |
| Letters or a figure as the subject | Kinetic typography, character cel | none |
| Not arriving: a wait or a walkthrough | Loader loop, interface flow | none |

The last row is deliberately labelled not intros. Loaders and interface flows
were the two largest groups in the corpus the pack was measured from, which is
exactly why the label matters: proposing a loader when someone asked for an
entrance is a category error, and the sheer volume of loader material makes it
an easy one. Their easing and stagger are still the cleanest vocabulary to
borrow, because a loop that runs forever cannot hide sloppy timing.

## Own work

Complete, approved builds at full fidelity. The highest value files here, because
nothing about them is a sample: they shipped.

| File | What it is |
| --- | --- |
| `reference/own-work/boot_formnodal-wordmark-skip-button.html` | Liquid fill boot with a skip control. The most complete of the boot set. |
| `reference/own-work/boot_formhub-wordmark.html` | Same technique, different wordmark and palette. |
| `reference/own-work/boot_formdamn-wordmark.html` | Same technique, denser blob count, so the fill reads smoother. |
| `reference/own-work/boot_formimdb-wordmark.html` | Same technique, wider lockup, so the fill travels further. |
| `reference/own-work/boot_sonny-wordmark.html` | Shortest wordmark, so the fill completes fastest and the goo joins are clearest. |
| `reference/own-work/PROPRIETARY.md` | The record of files that were removed from this folder. |

Reading the five boot files together is the useful exercise: one technique across
five brands separates the parameters that carry the brand, which are blob count,
fill direction and glow warm-up, from the ones that carry the technique, which are
the goo filter and the clip path and never change.

## The continuous vector morph, with no bundled build

The pack ships no finished morph and no sample frame set. The technique is
written out in `sub-skills/frame-morph-engine/SUB-SKILL.md`, and the frames are
always the user's own.

**What it is.** Two or more drawn poses of one mark become a single continuous
motion. Each supplied frame is a key; the motion between keys is computed by
tracking each element across frames, resampling outlines to a shared point
count, interpolating rotation and scale apart from shape change, and spending
time where the geometry changes most.

**When to use it.** The user hands over numbered vector frames, or several states
of one logo, and wants motion rather than a flipbook, delivered as Lottie or
vector data. For two marks that share no structure, a dot decomposition (logo
morph in the technique catalog) is the better route. For a single static logo
there is nothing to morph between: pick another archetype.

**What to ask the user for.** One SVG per pose, numbered in the file name
(`frame-001.svg`, `frame-002.svg`), all exported from the same artboard so every
`viewBox` matches. Each shape a separate path element with one subpath, with compound
paths released and text and effects outlined. Stroke width and stroke paint in
each path's inline `style` attribute (in an SVG export dialog, choose inline style
rather than internal CSS), and linear gradients left as drawn. Keep variants and
flat colour versions out of the frame folder. Confirm that they own the artwork
or may animate it. Run `scripts/inventory_assets.py` on the upload before
anything else: it reports the frame count and shared canvas, and stage zero of
the morph pipeline then checks for duplicate frames, which mark a loop, and
overshoot frames, which are part of a settle rather than keys.

**The parameters that matter** (`scripts/vector_morph.py`): `--duration`, the
motion seconds, default 2.4; `--hold`, the held final pose, default 0.4;
`--fps`, default 60; `--substep`, a baked key every n frames, default 2;
`--corner`, the angle in degrees that counts as a sharp corner, default 30;
`--classes-by stroke-width`, which keeps heavy and light strokes apart; and
`--drop-overshoot`, for a set with a designed overshoot frame. The script prints
the total frame count to pass to `scripts/qa_motion.py --expect-frames`.

For the delivery side of a morph, a theming hook through one inherited colour and
a progress bar locked to the animation frame, start from
`assets/themed-shell.html`.

## Pulling an asset back out

An embedded poster cannot be opened directly. `scripts/extract_reference.py`
unpacks any of them to a real file.

```bash
python3 scripts/extract_reference.py --list
python3 scripts/extract_reference.py --match "liquid boot" --out ./ref-out
python3 scripts/extract_reference.py --page own-work --out ./ref-out
```

Posters are single frames. Open the build itself in a browser when the timing is
the thing being studied.

## What reference is not

For looking, not a parts bin.

The reason is practical rather than cautious. A copied reference always reads as
a copied reference: it carries the timing of a different mark, built for a
different brief, and it will look borrowed next to the work around it. The thing
worth taking is never the motion. It is the decision underneath: why that draw
order, why that stagger value, why the flash lands where it does.

The measured numbers the pack rests on are in `references/motion-defaults.md`.

# Reference Index

The looking library: a hundred and two catalogued reference animations and seven
finished builds. Open it during ideation the way an illustrator opens a reference
folder, then build something that is not any of it.

## Contents

- How the library is packaged, and why
- The catalog pages
- Own work, the finished builds and their source artwork
- Pulling an asset back out
- What the corpus is not

## How the library is packaged, and why

Every image is embedded in an HTML page as a data URI rather than sitting
beside it as a file. That is a budget decision with a real consequence: media
inside a skill counts against a sixty-seven file ceiling and consumes the
conversation's upload slots, while HTML counts only against the two hundred file
limit. Embedding takes the media count to zero, so all sixty-seven slots stay
free for the user's own artwork and for the outputs of the work.

Each archetype appears in two forms, because they answer different questions.

**Motion grids** show up to nine samples animating together at ten frames per
second. Read these for feel: weight, stagger, snap, the quality of an arrival.
None of that survives being sampled into stills.

**Filmstrips** give each sample a row of seven frames sampled evenly across its
duration, labelled with runtime, frame rate and whether it loops. Read these for
structure: where the resolution beat lands, whether there is a hold, what changes
between the first frame and the last. One glance shows a whole timeline, which an
animation cannot.

Every page carries a toggle between the two, plus a table of per-sample
measurements: duration, frame rate, canvas, background, cycle and motion energy.

## The catalog pages

Start at `reference/catalog/index.html`.

| Page | Holds | Open it when |
| --- | --- | --- |
| `reference/catalog/index.html` | Overview, corpus figures, links to everything | Starting ideation, or checking an empirical default |
| `reference/catalog/reveal.html` | Stroke draw, brush ink, logo morph | The mark should arrive by being drawn, painted or transformed |
| `reference/catalog/assembly.html` | Particle assembly, geometric assembly, isometric 3D | The mark should arrive by parts converging |
| `reference/catalog/material.html` | Liquid morph, energy burst, glitch datamosh, shard transition | The mark should arrive through a substance or a force |
| `reference/catalog/type-character.html` | Kinetic typography, character cel | Letters or a figure are the subject rather than the mark |
| `reference/catalog/not-intros.html` | Loader loop, interface flow | The brief is a wait rather than an entrance, or you need the cleanest easing vocabulary in the corpus |
| `reference/catalog/own-work.html` | The seven finished builds, with posters and links | Looking for a complete worked example rather than a sample |

The two archetypes on the last page are deliberately labelled not intros. They
are the two largest groups in the corpus, which is exactly why the label matters:
proposing a loader when someone asked for an entrance is a category error, and
the sheer volume of loader material makes it an easy one.

## Own work

Complete, approved builds at full fidelity. The highest value files here, because
nothing about them is a sample: they shipped.

| File | What it is |
| --- | --- |
| `reference/own-work/icon-open_final.html` | Finished opening sequence. Continuous vector morph, themed through one inherited colour, with a frame-locked status readout and progress bar. Read the stylesheet for the theming contract and the runtime block for the frame locking. |
| `reference/own-work/icon-close_final.html` | The closing sequence, same shell, reversed journey. Compare the word lists and the sub-line to see what changes between an entrance and an exit. |
| `reference/own-work/boot_formnodal-wordmark-skip-button.html` | Liquid fill boot with a skip control. The most complete of the boot set. |
| `reference/own-work/boot_formhub-wordmark.html` | Same technique, different wordmark and palette. |
| `reference/own-work/boot_formdamn-wordmark.html` | Same technique, denser blob count, so the fill reads smoother. |
| `reference/own-work/boot_formimdb-wordmark.html` | Same technique, wider lockup, so the fill travels further. |
| `reference/own-work/boot_sonny-wordmark.html` | Shortest wordmark, so the fill completes fastest and the goo joins are clearest. |
| `reference/own-work/icon-source-frames/` | The eleven numbered cels the morph was built from. Real input for `scripts/vector_morph.py`. |
| `reference/own-work/icon-source-frames-white.svg` | A flat white variant, kept outside the frame folder on purpose. A stray file inside a frame folder is not a key, and the loader now says so rather than corrupting the chains. |

Reading the five boot files together is the useful exercise: one technique across
five brands separates the parameters that carry the brand, which are blob count,
fill direction and glow warm-up, from the ones that carry the technique, which are
the goo filter and the clip path and never change.

### The source cels

Eleven numbered cels in the shared canvas the morph was built in.

- `reference/own-work/icon-source-frames/simplicity_icon-ani_frame-001.svg`
- `reference/own-work/icon-source-frames/simplicity_icon-ani_frame-002.svg`
- `reference/own-work/icon-source-frames/simplicity_icon-ani_frame-003.svg`
- `reference/own-work/icon-source-frames/simplicity_icon-ani_frame-004.svg`
- `reference/own-work/icon-source-frames/simplicity_icon-ani_frame-005.svg`
- `reference/own-work/icon-source-frames/simplicity_icon-ani_frame-006.svg`
- `reference/own-work/icon-source-frames/simplicity_icon-ani_frame-007.svg`
- `reference/own-work/icon-source-frames/simplicity_icon-ani_frame-008.svg`
- `reference/own-work/icon-source-frames/simplicity_icon-ani_frame-009.svg`
- `reference/own-work/icon-source-frames/simplicity_icon-ani_frame-010.svg`
- `reference/own-work/icon-source-frames/simplicity_icon-ani_frame-011.svg`

Frames one and eleven are identical, which marks the set as a loop. Frame ten
sits past the final pose and returns to it, which makes it a designed overshoot
rather than an independent key. Neither fact is visible by looking; both were
found by measuring, which is the argument for stage zero of the morph pipeline.

## Pulling an asset back out

An embedded image cannot be opened directly, and some work needs a sheet at full
size in its own window. `scripts/extract_reference.py` unpacks any of them.

```bash
python3 scripts/extract_reference.py --list
python3 scripts/extract_reference.py --match stroke-draw --out ./ref-out
python3 scripts/extract_reference.py --page material --out ./ref-out
```

Motion grids are animated, so a still image viewer shows only their first frame.
Open those in a browser when the timing is the thing being studied.

## What the corpus is not

A looking library, not a parts bin.

The reason is practical rather than cautious. A copied reference always reads as
a copied reference: it carries the timing of a different mark, built for a
different brief, and it will look borrowed next to the work around it. The thing
worth taking is never the motion. It is the decision underneath: why that draw
order, why that stagger value, why the flash lands where it does.

The corpus was reduced from roughly a hundred and seventy megabytes of source to
fit the pack's ceilings, so frames are sampled and grids are compressed. These
are for study rather than measurement. Everything measurable was already
extracted into the motion defaults reference that sits beside this file.

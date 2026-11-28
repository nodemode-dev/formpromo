# Reference Index

Seven finished builds, the owner's own work, and their source artwork. Open them
for a complete worked example, then build something that is not any of them.

## Contents

- How the pages are packaged, and why
- The catalog pages
- The archetypes, by how the mark arrives
- Own work, the finished builds and their source artwork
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
| `reference/catalog/own-work.html` | The seven finished builds, with posters and links | Looking for a complete worked example |

## The archetypes, by how the mark arrives

The pack bundles no third-party samples. Each archetype is described in
`references/technique-catalog.md`: what it suits, where its beats fall, how it is
built, and the detail that decides it. Use this grouping to pick which entries to
read during ideation.

| The mark arrives by | Archetypes to read | Worked example in own work |
| --- | --- | --- |
| Being drawn, painted or transformed | Stroke draw, brush ink, logo morph | The icon open and close sequences (continuous vector morph) |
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

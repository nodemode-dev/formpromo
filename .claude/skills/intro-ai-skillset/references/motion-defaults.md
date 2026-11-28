# Motion Defaults

Measured parameters from the corpus of reference animations catalogued when this
pack was written (not bundled; the figures below are what was kept). These
are the numbers to fall back to when nothing in the brief decides, and the
numbers to deviate from on purpose when something does.

## Contents

- Corpus-level figures
- Per-archetype duration and energy
- Motion energy against brand register
- The three-beat structure
- Composition rules observed across the corpus
- Easing
- Render defaults
- Deviating on purpose

Read this for craft parameters. Do not read it for concepts. A slate built from
defaults is a slate of defaults, and `concept-lab` exists to prevent exactly
that. The distinction that matters: the concept should surprise, the timing
should not.

## Corpus-level figures

| Parameter | Measured | Notes |
| --- | --- | --- |
| Median duration, all files | 3.92 s | Quartiles at 2.62 s and 5.44 s |
| Median duration, one-shot only | 4.52 s | Quartiles at 3.40 s and 5.94 s. This is the intro figure |
| Median cycle, looping files | 3.66 s | Lower quartile 2.19 s |
| Working range | 2 s to 6 s | 65 of 98 timed files |
| Dominant frame rates | 25, then 33 | 50 appears only for particle and glitch work |
| Background | 55 dark, 29 light, 14 mid | Dark is the default for a logo reveal |
| Loop against one-shot | 69 loop, 29 one-shot | Loaders loop. Logo intros are one-shot |
| Aspect | 76 landscape, 19 square, 6 portrait | Square is social, portrait is stories |

Sub-two-second files, eighteen of them, are stingers, transitions and interface
micro-states rather than intros. Files past seven seconds, fifteen of them, are
explainer loops and walkthroughs, not intros.

**Default for a logo intro with no other guidance:** three and a half to four and
a half seconds, one-shot, dark background, ending on a held lockup for the last
eight hundred to twelve hundred milliseconds.

## Per-archetype duration and energy

Motion energy is mean frame-to-frame difference, so it measures how busy a piece
is. It is useful as a sanity check: a corporate brief with an energy figure near
thirty has almost certainly been given the wrong treatment.

| Archetype | Files | Median duration | Median energy |
| --- | --- | --- | --- |
| GLITCH_DATAMOSH | 3 | 3.15 s | 29.0 |
| BRUSH_INK | 3 | 8.04 s | 14.1 |
| ENERGY_BURST | 2 | 2.38 s | 13.4 |
| PARTICLE_ASSEMBLY | 7 | 5.48 s | 7.8 |
| CHARACTER_CEL | 6 | 4.54 s | 5.7 |
| LIQUID_MORPH | 9 | 4.13 s | 5.5 |
| KINETIC_TYPO | 7 | 3.14 s | 3.7 |
| SHARD_TRANSITION | 4 | 2.42 s | 2.9 |
| GEOMETRIC_ASSEMBLY | 7 | 3.60 s | 2.5 |
| ISOMETRIC_3D | 4 | 1.06 s | 2.1 |
| LOADER_LOOP | 19 | 3.60 s | 1.6 |
| STROKE_DRAW | 10 | 4.96 s | 0.9 |
| UI_SCREEN_FLOW | 16 | 4.30 s | 0.9 |
| LOGO_MORPH | 5 | 5.22 s | 0.7 |

Two readings worth carrying. Stroke draw and logo morph are quiet techniques, so
they need duration rather than intensity, and rushing them is the usual mistake.
Isometric rotation is the fastest thing in the corpus because a turn reads
instantly, so giving it four seconds pads it.

## Motion energy against brand register

Measured across the corpus, energy clusters by the kind of company:

- Corporate, financial, healthcare, enterprise software: 0.1 to 5
- Consumer, retail, lifestyle, playful: 5 to 20
- Gaming, music, streetwear, entertainment: 20 to 65

Use it to check a proposal against the brief before building. A treatment three
bands away from the register is either a deliberate, defensible choice or a
mistake, and saying which is part of the concept.

## The three-beat structure

Nearly every successful one-shot in the corpus is entrance, resolution, hold.

**The hold is the most commonly omitted beat and the most important.** The mark
must sit still, fully formed, for at least eight hundred milliseconds before the
piece ends or cuts. Without it the viewer never registers the mark, which means
the animation failed at its only job however good the motion was.

A four second default splits roughly: entrance from zero to two point four
seconds, resolution from two point four to three point two, hold from three point
two to four.

## Composition rules observed across the corpus

**Stagger over simultaneity.** No successful corpus example animates every
element on the same timeline. Forty to one hundred and twenty milliseconds,
shorter as element count rises.

**Overshoot on arrival.** Elements that snap into final position overshoot by
three to eight percent and settle back. Pure deceleration reads as sluggish.

**One accent colour.** Dark-background examples almost universally use a single
saturated accent against neutral. Median saturation on dark backgrounds is 0.17;
on light backgrounds it is 0.03. Multi-colour is reserved for logo morphs and for
playful consumer brands, where median saturation on mid-tone backgrounds rises to
0.74.

**Animate transform and opacity only.** Every other property triggers layout or
paint and will drop frames during capture. This is not a style preference, it is
what makes frame-stepped capture produce the length it claims.

## Easing

| Use | Curve |
| --- | --- |
| General entrance, hard deceleration | cubic-bezier(0.16, 1, 0.3, 1) |
| Snap and lock with overshoot | cubic-bezier(0.34, 1.56, 0.64, 1) |
| Type settle, fast out with a long tail | cubic-bezier(0.22, 1, 0.36, 1) |
| Stroke draw on dash offset | cubic-bezier(0.65, 0, 0.35, 1) |
| Whole-piece global ease, rest to rest | smootherstep, the fifth-order polynomial |

Never ease linearly, with one exception: a continuously rotating element in a
loop, where any ease produces a visible pulse once per cycle.

## Render defaults

```
duration:      4.0 s one-shot, 1.2 s loop cycle
fps:           60 for browser delivery, 25 or 30 for video, 50 for glitch and particle
canvas:        1920x1080 landscape, 1080x1080 square, 1080x1920 portrait
background:    a dark token, not a hard-coded colour
stagger:       60 ms default
beats:         entrance 60 percent, resolution 20 percent, hold 20 percent
output:        H.264 MP4 for preview, the deliverable format from the brief
```

The frame rate split is deliberate. Browser delivery runs at sixty because the
display does and because a vector player is interpolating anyway. Video encodes
at twenty-five or thirty because that is what the corpus and most delivery
pipelines use. Render, then encode; do not author at the encode rate.

## Deviating on purpose

Every number here is a starting point that has been beaten by a specific brief.
Deviation is expected. What is not acceptable is deviating without noticing.

State the deviation and the reason in one line: a seven-second runtime because
the client's cold start is seven seconds, a two-second runtime because it plays
on every navigation, an energy of forty on a corporate brief because the product
is a security tool and the aggression is the message.

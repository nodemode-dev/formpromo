# Technique Catalog

The archetypes an intro can belong to, what each suits, its beat structure, how it
is built, and what it costs. Read during ideation to widen a slate.

## Contents

- How to use the archetypes
- The fourteen archetypes, from stroke draw to character cel
- Which three are not intros: loader loop, interface flow, and why that matters
- Cross-archetype combinations worth trying

The taxonomy is empirical. A corpus of reference animations was catalogued frame
by frame when this pack was written, and the durations and motion-energy figures
below come from that measurement rather than from intuition. The corpus itself
is not bundled: what it taught is written into each entry, so the entry is the
reference. Each one says what the archetype suits, where its beats fall, how to
build it, and the one detail that decides whether it works.

For a complete worked example, open the owner's finished builds listed in
`reference/INDEX.md`: the liquid fill boots show a clip-path fill under a goo
filter. The continuous vector morph has no bundled build; `reference/INDEX.md`
and `frame-morph-engine` describe it and what to ask the user for.
Study the decision, then build something that is not them: a copied reference
carries the timing of a different mark and reads as borrowed.

The numeric defaults that go with these archetypes, durations, easing curves and
the beat split, are a separate reference that the sub-skills load alongside this
one.

## How to use the archetypes

Three rules make this catalog useful rather than decorative.

**Count archetypes when diverging.** Two concepts from the same archetype are one
concept. The concept gate counts them for this reason.

**Cross them deliberately.** The strongest concepts are usually one archetype
executed with another's grammar. Typography built by a particle system. A
progress meter whose fill is liquid. Stroke drawing that obeys gravity. Crossing
is cheap to try and rarely tried.

**Note which are not intros.** Three of the fourteen appear frequently in the
corpus and are not logo intros at all. They are listed because their timing
vocabulary transfers and because mistaking one for an intro is a real error.

## 1. STROKE_DRAW, the self-drawing line

A path draws itself on as though hand-drawn, then fills or holds as the finished
mark.

The most transferable archetype in the set, because it works on any logo
expressible as an outline, which is most of them. That ubiquity is also its
weakness: it is the treatment every tool reaches for first, so it needs a second
idea to not read as a default.

- Suits: monoline marks, script wordmarks, badge outlines, icon sets.
- Beats: draw on for about sixty percent of the runtime, fill or solidify for
  twenty, hold for twenty.
- Build: animate dash offset from the full path length down to zero, with the
  dash array set to that length. Stagger multi-path marks by sixty to one hundred
  and twenty milliseconds. Never ease linearly.
- Draw order is the design decision. Drawing in the order a hand would beats
  drawing in document order, and the difference is large.
- Variants: a neon version duplicating the path, blurring the copy
  and animating both, and a minimal version where a very thin stroke on black is
  the entire mark with no fill at all.
- To escape the default: give the drawing head weight so the line trails behind
  it, draw in an unexpected order, or have a second element react to the head.

## 2. PARTICLE_ASSEMBLY, points converging into the mark

Scattered points, dust or energy converge and resolve into the logo.
Reads as premium technology. Highest median motion energy in the corpus after
glitch.

- Suits: solid or filled marks, emblems, anything with a strong silhouette.
- Beats: scatter and swirl for forty percent, convergence for thirty-five, snap
  and flare for ten, hold for fifteen.
- Build: sample the mark's alpha to get target positions, seed particles at
  random offsets on a ring or a sphere, and interpolate toward targets with
  per-particle delay jitter. Canvas handles roughly two thousand particles before
  a points-based approach becomes necessary.
- Convergence must decelerate hard. A soft arrival wastes the whole build.
- The impact flash at the moment of resolution is what sells it. Convergence
  without it reads as cheap, and this is the single most commonly omitted detail
  in the archetype.

## 3. GEOMETRIC_ASSEMBLY, parts locking into place

The mark's constituent shapes fly, rotate or slide in and lock together.

- Suits: marks built from discrete primitives, which covers most modern logos.
- Beats: staggered entry for fifty percent, lock and settle for twenty-five, hold
  for twenty-five.
- Build: decompose the vector into its paths and animate each with an independent
  transform origin. Stagger forty to eighty milliseconds.
- Overshoot slightly on the lock rather than decelerating into it.
- A rotation of eight to fifteen degrees resolving to zero adds life. Past twenty
  degrees it reads as chaotic rather than energetic.
- Cost: the grammar is stronger than most marks, so results across different
  brands look alike. Needs a specific reason for the assembly order.

## 4. LIQUID_MORPH, organic transformation

Fluid shapes flow and morph, either into the mark or as ambient motion behind
it. The owner's liquid fill boots in `reference/own-work/` are a worked example
of the metaball route used as a fill rather than as a loop.

- Suits: rounded or organic marks, and as a background layer under any mark.
- Beats: continuous. This archetype loops naturally and often has no resolution
  beat at all, which makes it a strong loader and a weak intro on its own.
- Build: path morphing between outlines with matched node counts, or a metaball
  approach. The motion physics sub-skill carries the three metaball
  implementations and the choice between them, which is driven by delivery
  format rather than by taste.
- The constraint that bites: paths must have compatible node counts to
  interpolate cleanly. Producing that correspondence properly is the subject of
  `sub-skills/frame-morph-engine/SUB-SKILL.md`.
- Cost: legibility. Liquid wants to lose the silhouette, and the silhouette is
  the brand.

## 5. KINETIC_TYPO, type as the subject

Letters flip, drip, stretch, count or rearrange.

- Suits: wordmark-only brands, channel intros, title cards.
- Beats: per-character stagger of fifty to ninety milliseconds, with the whole
  word settled by about seventy percent of the runtime.
- Build: split into per-character elements and animate with index-based delay.
  Outline the type to paths for delivery, which removes the font dependency at
  the cost of editability. For drip or melt effects, use a mask with an animated
  irregular edge.
- Animate transform and opacity only. Animating letter spacing or width triggers
  layout and will stutter during capture.
- Licensing: a font used in a commercial intro needs a licence that covers it.

## 6. GLITCH_DATAMOSH, corruption as language

Channel separation, scanline tearing, block displacement, either as the piece or
as a secondary layer on another archetype. By far the highest motion energy in the corpus, at
roughly six times the median.

- Suits: gaming, music, streetwear, tech with an edge. Wrong for finance,
  healthcare and anything trading on stability.
- Beats: short bursts of eighty to two hundred milliseconds, three to five across
  the piece, resolving clean.
- Build: three tinted copies of the mark offset by a few pixels on a jittered
  timer, plus slice displacement through randomised horizontal bands.
- The glitch must resolve. Ending unstable reads as a rendering bug rather than a
  style choice.
- Step the corruption on discrete frames rather than sliding it, or it looks like
  a blur instead of a fault.

## 7. BRUSH_INK, painted reveal

A brush stroke or ink spread reveals the mark.

- Suits: heritage brands, food, craft, editorial.
- Beats: stroke sweep for about fifty-five percent, mark emerging for
  twenty-five, hold for twenty.
- Build: an animated mask whose shape is a hand-drawn brush texture, swept across
  the mark.
- The mask edge is the entire technique. A clean edge reads as a wipe, not a
  brush. Irregularity, bristle gaps and a slightly ragged leading edge are what
  make it convincing.

## 8. ISOMETRIC_3D, dimensional rotation

The mark exists as a three-dimensional object that rotates, flips or extrudes. Notably the shortest median duration in the corpus at around one
second, because a rotation reads instantly.

- Suits: marks with a strong geometric primitive, or letterforms that extrude
  well.
- Beats: rotate in for sixty percent, settle to the hero angle for twenty, hold
  for twenty.
- Build: three-dimensional transforms for simple cases, a real renderer for
  extruded type or true lighting.
- Flat-shaded isometric with three tone values is often cleaner and much cheaper
  than lit rendering, and it survives being recoloured by a host theme.

## 9. SHARD_TRANSITION, angular wipe

Angular shards sweep across frame, revealing or concealing. Very
fast, three hundred to six hundred milliseconds total.

- Suits: transitions between sections rather than logo reveals themselves.
- Build: polygon clip path animation, or a set of triangular elements with
  staggered sweeps.
- Use as connective tissue inside a longer piece. As a whole intro it has no
  resolution beat.

## 10. LOGO_MORPH, one mark becomes another

The first mark dissolves into a common primitive, such as coloured dots, that
rearranges into the second mark.

- Suits: rebrand reveals, parent brand to sub-brand, before and after, and any
  product whose story is a transformation.
- Beats: hold the first mark for twenty percent, decompose for twenty-five,
  rearrange for thirty, resolve the second for twenty-five.
- Build: decompose both marks into a common primitive such as dots, strokes or
  rectangles, match by nearest neighbour, then interpolate position and colour.
  The dot decomposition is the most reusable single technique in the corpus,
  because it works between any two marks regardless of their geometry.
- For a continuous vector morph between related marks rather than a dot
  decomposition, use `frame-morph-engine`. It needs two or more drawn poses of
  the mark from the user, exported on one shared artboard; it suits related
  states of one mark, where the dot route suits marks that share nothing.

## 11. ENERGY_BURST, emission and impact

Lightning, shockwaves, radial energy. Most often seen as a secondary layer, which
is the correct way to use it.

- Suits: impact moments. Pair with another archetype rather than using alone.
- Beats: a burst of one hundred to three hundred milliseconds, decaying over four
  hundred to eight hundred.
- Build: a radial gradient scaled from zero with opacity decay. Lightning from a
  recursive midpoint-displacement path redrawn every two or three frames.
- Layer it on the resolution beat of an assembly or a draw. It is punctuation,
  and punctuation used as a sentence is noise.

## 12. LOADER_LOOP, the waiting state

The largest group in the corpus. Dots, bars, spinners, progress rings.

**These are not intros.** They loop indefinitely and have no resolution beat. Do
not propose one when someone asks for a logo intro.

They matter for two reasons. They are the correct answer when the brief is a
loader, which is a different moment with different constraints. And they are the
best source of easing and stagger vocabulary in the corpus, because a loop that
runs forever cannot hide sloppy timing.

- Cycle length: eight hundred milliseconds to two seconds.
- The first frame must equal the last. See the loop closure gate.

## 13. UI_SCREEN_FLOW, interface walkthrough

Product screens sliding, forms transitioning, app demos.

Also not intros. These are product marketing, and building one when an intro was
requested is a category error. Retained because their transition timing and
stagger transfer, and because an intro often front-ends one.

## 14. CHARACTER_CEL, illustrated figure animation

Hand-drawn or cel-style character motion.

The highest-craft archetype and the least procedurally generable. A poorly
animated character is worse than no character. Two honest routes: a tightly
constrained rig where hierarchical transforms and secondary motion do the work,
which is achievable, or supplied artwork from an illustrator, which is the real
answer for anything expressive. Say which one is being proposed. Do not promise
character work and deliver a rotating shape with eyes.

Blink timing carries more perceived life than any other single detail.

## Cross-archetype combinations worth trying

- Typography built by a particle system that never knew it was spelling anything.
- A progress meter whose fill is liquid and whose surface obeys tension.
- Stroke drawing where the head has weight and the line trails behind it.
- Geometric assembly under a goo filter, so parts merge instead of docking.
- A logo morph where the common primitive is not dots but the strokes of the
  mark itself.
- A glitch whose corruption bands are the shards of a shard transition.
- A character whose only animation is reacting to a mark arriving by another
  archetype entirely.

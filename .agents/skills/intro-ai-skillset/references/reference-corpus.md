# Reference Corpus

What the bundled demonstrations actually are, which of their decisions are
principles, and which are specific to their brief and must not be carried into
the next one.

## Contents

- Demo one, the icon morph pair
- Demo two, the wordmark liquid fill
- What the two demos have in common, and why that is a warning
- The wider corpus, and why it is not bundled
- How to look at reference without copying it

Read this during ideation so you can recognise a candidate concept that is
quietly one of these wearing a different colour.

## Demo one: the icon morph pair

**The brief.** A designer supplied eleven numbered vector cels showing a compact
mark turning and expanding into a larger mark. They wanted one continuous motion
graphic, not a flipbook, delivered as vector animation data, and eventually as
two separate one-shot files: an opening that expands into the large mark, and a
closing that collapses back to the compact one.

**What it does.** The mark falls and turns, loops peel away from the ribbon with
gooey necking, coils separate and rejoin, and the whole thing expands into the
final lockup with a spring on the arrival. The closing runs the journey the other
way with its own anticipation and landing. Each sequence holds its final pose,
then dissolves to nothing, at a duration specified to the frame.

**What was hard.** Element counts change between cels, so shapes are born and
absorbed. Paint order changes between cels, which vector animation data cannot
express directly. The supplied cels included a designed overshoot. Two cels were
identical, marking a loop. None of these were visible from looking at the frames;
all of them were found by measuring.

**Principles worth reusing.**

- Supplied cels are keys in a continuous system, never a slideshow.
- Time is allocated by geometric change, with dwell on structural events.
- Rotation is decomposed from shape or it collapses.
- Splits and merges are events that deserve goo and time.
- The final artifact is proven by stepping and measuring, not asserted.
- Endpoints must be exact against the source artwork.

**Do not carry forward.**

- The specific gesture: fall, unfurl, expand, settle. It belonged to that mark.
- Two files named opening and closing as an inevitable structure. It was that
  brief.
- The particular runtime and hold. Those were requested numbers.
- Gooey peeling as a signature. It was right because that mark changed topology.
  On a mark that does not, it is decoration.

## Demo two: the wordmark liquid fill

**The brief.** A boot splash for an application. A wordmark that starts hollow
and fills with liquid over several seconds, with a tagline arriving late, and on
one variant a skip control.

**What it does.** Dozens of blobs fly in from off-frame on staggered arcs with
mid-flight wobble and squash, merge under a goo filter into a rising pool, and
fill the wordmark through a clip path made from the letter outlines. The glow
warms as the fill rises. A tagline fades in near the end.

**What is clever about it.** The liquid never knows it is a wordmark. It is a
physical system happening behind a mask, so the letters fill the way a real
vessel would, including trapped pockets and a choppy waterline. Compare this with
animating each letter, which produces a completely different and much more
ordinary result.

**Principles worth reusing.**

- A clip path turns any outline into a container, and any container can be filled
  with anything: liquid, light, particles, type, data.
- Individually staggered arrivals with per-element arcs read as a system rather
  than a group animation.
- A filter-level goo is the cheap route to fusion when the delivery is a browser.
- Warming the glow as the fill rises ties two unrelated properties into one
  perceived event.

**Do not carry forward.**

- Liquid as the default material. It was chosen; choose again.
- The seven-second runtime. That was that application's cold start.
- Bottom-up filling. A container can fill from anywhere, or drain.
- The exact palette treatment. It was that brand.

## What the two demos have in common, and why that is a warning

Both are brand marks that transform over a few seconds against a dark field, both
resolve into the finished logo, and both end on a defined state. That is a
narrow slice of what an intro can be, and it is narrow because it is two briefs,
not because it is the shape of the category.

The technique catalog lists fifteen families. These two demos occupy parts of
three of them. When a concept slate comes back looking like either demo, the
slate has not searched; it has recalled.

## The wider corpus

When the pack was written, a wider set of reference animations spanning all
fourteen archetypes was measured frame by frame. That set is not bundled, because
it has no recorded source or licence. What it taught is kept in the pack's own
words: the archetypes, their beats and build notes in the technique catalog, and
every measured number in the motion defaults reference that sits beside this
file. Those two files are what the numbers in this pack rest on.

The only animations bundled are the two demos above, as the owner's finished
builds in `reference/own-work/`, listed in `reference/INDEX.md`.

## How to look at reference without copying it

Reference is for looking, not a parts bin.

The reason to keep it that way is practical rather than cautious. A copied
reference always reads as a copied reference: it carries the timing of a
different mark, built for a different brief, and it will look borrowed next to
the work around it. The thing worth taking from a reference is never the motion
itself. It is the decision underneath: why that draw order, why that stagger
value, why the flash lands where it does.

The useful exercise: find the archetype in the technique catalog closest to the
brief, read the detail its entry says decides it (the draw order, the impact
flash, the mask edge, the clean resolve), then apply that decision to a mark it
was never made for. The same goes for the two demos: take the principle listed
under each, never the gesture.

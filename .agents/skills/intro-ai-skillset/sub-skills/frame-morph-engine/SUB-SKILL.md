---
name: frame-morph-engine
description: "Turn a supplied set of cels, exported SVG frames, or several logo states into one continuous vector morph instead of a flipbook. Covers element tracking across frames, vertex correspondence, splits and merges, rigid decomposition so rotation sweeps instead of collapsing, distance-based retiming, and Lottie emission. Load whenever numbered frames are supplied, or when a morph is choppy, jerky, or collapses through itself."
---

# Frame Morph Engine

## Purpose

Take frames a designer drew and produce motion between them that the designer did
not have to draw. The supplied frames become keys in a continuous system, not
images to be shown in sequence.

## Preconditions

A concept exists, and the concept genuinely needs the supplied frames. A frame
set is not an instruction to morph. Sometimes the right answer is to use frame
one and frame nine as endpoints and invent the middle entirely, and that decision
belongs to `concept-lab`, not here.

The frames are the user's own. The pack ships no sample frame set, so with none
supplied, ask for them: one SVG per pose, numbered in the file name, exported
from one shared artboard, each shape a separate single-subpath path element with its
stroke width and paint in an inline `style` attribute. The full list, and the
`scripts/vector_morph.py` parameters that matter, are in `reference/INDEX.md`
at the pack root. Do not draw frames for a mark and present them as the user's.

## The premise

A numbered frame set is a designer sketching a motion path. Each frame is a pose
they cared about. The gaps between them are not missing images, they are the
animation, and they are the part that has not been designed yet.

Three wrong answers, in increasing order of how convincing they look:

1. **Show each frame in turn.** Stop motion. Immediately obvious.
2. **Cross-fade between frames.** Ghosting. Two shapes visible at once, neither
   moving.
3. **Interpolate every path linearly with matched point counts.** Smooth and
   dead, with shapes collapsing through their own centres on any rotation.

The right answer is a correspondence problem solved properly, then retimed, then
given physical behaviour by `motion-physics`.

## Procedure

Load `references/morph-pipeline.md` for the full algorithm with the reasoning
behind each stage. The stages, in order, each of which has a known failure mode:

### 1. Parse

`scripts/svg_frames.py` reads each frame into elements with geometry, stroke
class, and resolved paint. Two details are load-bearing and both have already
caused visible defects.

**Gradient inheritance follows the whole link chain.** A gradient that references
another gradient inherits coordinates, units, stops **and the gradient transform**
from anywhere up that chain. Reading only the stops through the link, and the
transform from the referring element, silently rotates gradients on a subset of
elements. The symptom is a recolour that looks deliberate. See law three.

**Element identity is per frame.** Document order is not stable between frames,
so the third path in frame four is not necessarily the third path in frame five.
Never use index as identity.

### 2. Track

Match elements between consecutive frames with an optimal one-to-one assignment,
by a cost combining centroid distance and area ratio. Use a real assignment, not
a greedy pass over sorted costs. Greedy matching produces locally cheap pairings
that are globally wrong, and the visible result is one element flying across the
frame while its true partner sits still.

Elements with no partner are the interesting cases. An unmatched target is a
**birth**, an unmatched source is a **death**, and both are attached to the
nearest surviving element as their parent. Those attachments become the split and
merge events that `motion-physics` renders as goo.

### 3. Build strands

A strand is one element followed through every frame it exists in, with a
visibility span. Seeds are the elements of the final frame traced backward, plus
any orphan traced both ways. Every element in every frame must belong to exactly
one strand; an unowned element is a hole that will pop.

### 4. Resample and correspond

Resample every strand to a shared vertex count around its perimeter by arc
length, snapping sharp corners to the nearest sample so corners survive. Sort the
snapped targets afterwards, because a snap can make targets non-monotonic and a
forward-only walk then produces a spike.

Then choose the cyclic offset and winding direction per key. This is the stage
that decides whether rotation looks like rotation. Choosing by sum of squared
distance to the previous key is wrong, because for a shape that rotates, the
cheapest point-to-point match is the one that does not rotate at all, so the
shape collapses through its own centre and re-expands. Choose by the residual
**after** an optimal rigid registration, with a penalty on the implied rotation
angle so near-symmetric shapes do not flip.

### 5. Decompose rigid from residual, including paint

For each strand, express each key as translation, rotation, uniform scale, plus a
residual shape. Unwrap the rotation across keys so it accumulates rather than
wrapping at half a turn. Interpolate the components separately: the centroid and
the angle and the scale on their own splines, the residual on its own.

This single change is the difference between a mark that sweeps an arc as it
turns and a mark that shrinks toward its centre and grows back out.

Decompose paint the same way, and give it its own form. A gradient stored as two
endpoints and interpolated component-wise will invert when the endpoints cross,
which happens whenever one travels much further than the other between keys.
Store midpoint, unwrapped angle and length instead. The failure is invisible in
the geometry and appears only as a one-frame spike in a rendered diff.

### 6. Retime

Do not divide the runtime evenly across keys. Measure how much geometry actually
changes in each key interval, then allocate time proportionally, and add dwell to
intervals that contain a structural event such as a split, a merge, a birth or a
phase change. Apply one global ease across the whole retimed span so the result
is a single smooth velocity curve rather than a sequence of accelerations.

Why it matters: a split or merge usually happens across a short geometric
distance, so even allocation can give it around one percent of the runtime, a
couple of frames, and the most interesting structural moment becomes invisible.
Distance allocation with event dwell brings it to a share the viewer can see.

### 7. Emit

Bake to the delivery format. For Lottie, sample the continuous system at a fixed
substep and write linear keyframes, which keeps the file honest about what it
will actually play.

Two Lottie-specific constraints worth knowing before designing around them:

- **Paint order cannot be animated.** When the source frames change which element
  is in front, the only reliable route is to carry the element more than once at
  different depths and switch visibility between the copies. Switch during the
  fastest motion, at a frame where the two copies are geometrically identical, so
  the swap is invisible.
- **Opacity switches are hold keyframes.** Where a split or merge is geometrically
  seamless, a hard visibility switch at the coincidence frame is correct and a
  cross-fade is not. Fading implies two objects; switching implies one.

## Gate

Every morph goes through `sub-skills/render-qa/SUB-SKILL.md` before it is shown.
The specific gates that catch this sub-skill's failures are single-frame pop
detection, the velocity profile, and source fidelity at every supplied key.

Source fidelity is the one people skip. Render the exact time of each key pose
and compare it against the supplied frame rendered at the same size. Disagreement
means a bug, not a style choice.

## Handoff

Hand back: the animation data, the key-by-key fidelity numbers, and a note of any
structural events and where they land in the timeline, because those are what
`motion-physics` needs to place goo.

## Common failure modes

- **Index as identity.** Document order changes between exports.
- **Greedy matching.** Use an optimal assignment.
- **Distance-based correspondence on rotating shapes.** Register rigidly first.
- **Even time allocation.** The single largest cause of jerky output.
- **Treating a designer's overshoot cel as a pose.** A frame that overshoots and a
  frame that returns are one settle, not two keys. Landing an overshoot inside a
  decelerating tail turns a snap into a wobble. Detect it by looking for a frame
  that is followed by a return to an earlier pose.
- **Altering paint to make the morph easier.** Never. See law three.

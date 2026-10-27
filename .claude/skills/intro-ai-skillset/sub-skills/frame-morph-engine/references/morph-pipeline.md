# Morph Pipeline

The algorithm behind `scripts/vector_morph.py`, written so it can be reimplemented
or adapted rather than only invoked. Every stage names the defect it prevents,
because the defects are what make the stage necessary.

## Contents

- Stage 0, read the frame set honestly
- Stage 1, parse to comparable geometry
- Stage 2, track elements between consecutive frames
- Stage 3, strands and ownership
- Stage 4, resample to a shared vertex count
- Stage 5, correspondence, the stage that decides quality
- Stage 6, rigid decomposition
- Stage 7, retiming
- Stage 8, emission
- Stage 9, verify against the source

## Stage 0. Read the frame set honestly

Before any geometry, establish four facts.

**Ordering.** File names usually sort correctly. Confirm the sort is numeric, not
lexical, or frame ten lands between one and two.

**Shared canvas.** All frames should share a canvas box. A frame with a different
box has been exported with a different crop and its coordinates need mapping
before anything else is true.

**Duplicate and overshoot frames.** Compare each frame against the others. Two
identical frames at the ends usually means the set is a loop. A frame that sits
past the final pose, followed by a return to it, is a designed overshoot: it is
part of a settle, not an independent key. Treat it as physics, not geometry, or
it will play as a slow wobble once the global ease slows the tail.

**Topology per frame.** Count elements per frame and note where the count
changes. Those change points are the structural events, and they are the moments
the piece is about.

## Stage 1. Parse to comparable geometry

Convert path data into cubic segments. Every command becomes a cubic, including
lines and quadratics, so there is one representation downstream. Apply element
transforms into coordinates so all geometry lives in the canvas space.

Resolve paint fully. For a gradient that links to another gradient, walk the
whole chain and take the first defined value for every attribute, including the
gradient transform, the units, and the endpoints. Then apply the transform to the
endpoints once, so downstream code carries transformed endpoints and no matrix.

Record per element: segments, closed flag, stroke width, resolved paint,
centroid, signed area, and a flattened polyline. Stroke width is the most useful
class label in stroke-based artwork, because designers use consistent weights for
consistent roles.

## Stage 2. Track elements between consecutive frames

For each adjacent pair of frames, within each paint class, build a cost matrix:

```
cost(a, b) = distance(centroid_a, centroid_b) + k * abs(log(area_a / area_b))
```

A value near twenty-five for k balances position against size for canvases a few
hundred units across. Position alone mismatches a shape that shrinks in place;
area alone mismatches two shapes of similar size in different corners.

Solve for the minimum-cost one-to-one assignment. For the element counts typical
of a logo, under about ten per class per frame, exhaustive search over
permutations is fast and exact. Greedy assignment over globally sorted costs is
the tempting shortcut and it produces globally wrong pairings, visible as an
element that teleports across the frame while its true partner does not move.

Unmatched targets are births, unmatched sources are deaths. Attach each to its
lowest-cost element in the other frame. That attachment is the parent, and it is
what makes a split look like a peel rather than an appearance.

## Stage 3. Strands and ownership

Seed a strand from every element of the final frame and trace backward through
the matches. Then seed from every orphan not already owned and trace both ways.
Assign every element in every frame to exactly one strand, and assert it, because
an unowned element renders as a shape that pops into existence.

Each strand carries a visibility span in key units. A strand that exists only
from key three to key five is invisible outside that span, and its boundary
frames are exactly where its split or merge events sit.

## Stage 4. Resample to a shared vertex count

Choose one vertex count per strand from its largest perimeter, clamped to a
sensible band. Too few loses corners, too many bloats the file with no visible
gain. Perimeter divided by eight, clamped between thirty-two and eighty-eight,
works well for logo-scale artwork.

Walk each key's outline by arc length and place vertices at even intervals. Then
find joints where the tangent turns sharply, above about thirty degrees, and move
the nearest sample exactly onto the corner so corners stay crisp.

Re-sort the target arc-length positions after snapping. A snap can move a target
behind its predecessor, and a cursor that only walks forward will then emit a
vertex far from where it belongs, which renders as a spike.

Normalise winding direction so every key runs the same way around the shape.

## Stage 5. Correspondence, the stage that decides quality

For each key after the first, choose a cyclic offset and optionally a reversal so
that vertex index i means the same material point across keys.

Centre both point sets on their centroids. For a candidate offset, compute the
optimal rotation and scale that map one onto the other:

```
a = sum over i of dot(P0_i, P1_i)
b = sum over i of cross(P0_i, P1_i)
angle = atan2(b, a)
residual = sum of squares of P1 minus (a*a + b*b) / sum of squares of P0
```

Pick the offset minimising the residual, plus a rotation penalty proportional to
one minus the cosine of the angle. The penalty matters for near-symmetric shapes,
where several offsets fit almost equally and the unpenalised choice may flip the
shape half a turn between adjacent keys.

Choosing by raw sum of squared distance instead, with no registration, is the
classic mistake. For a rotating shape the cheapest raw match is the identity,
which means the interpolation takes the straight-line path between corresponding
points, and every point travels through the middle. The shape shrinks to nothing
and grows back. It looks like a bug in the renderer and it is a bug in the cost
function.

## Stage 6. Rigid decomposition

Per strand, walk the keys and accumulate a similarity transform between
consecutive keys using the same registration maths. Accumulate the angle so it
unwraps past half a turn rather than jumping. Store per key: the centroid, the
accumulated angle, the accumulated scale, and the residual vertices with the
transform removed.

Evaluate at a continuous parameter by splining each component separately and
recombining. The result is that a turning mark sweeps an arc, because the
rotation is interpolated as an angle rather than as point positions.

Paint goes through the same decomposition, and it needs its own form. Do not
interpolate a gradient's two endpoints independently: when one travels much
further than the other between keys they cross, and the ramp reverses for a few
frames. Store the gradient as midpoint, angle and length instead, with the angle
unwrapped and taken relative to the strand's own rotation. The angle then cannot
flip and the length cannot go negative, so paint travels with the shape rather
than sliding across it or inverting.

This defect is invisible in the geometry. Every vertex moves smoothly and the
only symptom is a single-frame spike in a rendered pixel diff, which is the
argument for gating on rendered frames rather than on data.

## Stage 7. Retiming

Compute, per key interval, a distance measure summed over visible strands and
weighted by their vertex count so large shapes count more:

```
D_k = sum over strands of N * mean vertex displacement between key k and k+1
```

Add dwell to intervals containing structural events. A multiplier of a few tenths
of the mean, applied to intervals with births, merges or phase changes, is enough
to make the event visible without stalling the piece. Floor every interval at a
small fraction of the mean so a near-static interval still gets a few frames.

Build a cumulative distance array. Map output frame to key parameter by easing
the normalised frame position, scaling by total distance, and inverting through
the cumulative array. The eased position gives zero velocity at both ends; the
distance mapping gives constant perceived speed in between.

## Stage 8. Emission

Sample the continuous system every two output frames and emit linear keyframes.
Two-frame substep at sixty frames per second is visually indistinguishable from
per-frame and roughly halves the file.

Emit path keys only inside each strand's visible span, plus one frame either
side, so a strand does not carry data for the whole timeline.

Visibility is hold keyframes at the exact boundary frames. Where a split is
geometrically seamless, switching is correct and fading is wrong.

For paint order changes across the source frames, carry the affected element at
several depths with disjoint visibility windows and switch between them at a
frame inside fast motion where the copies coincide exactly.

## Stage 9. Verify against the source

Render the exact fractional frame corresponding to each key and compare against
the supplied frame rendered at the same size. Compare on drawn pixels only, since
background dominates otherwise, and report the mean absolute difference per key.

Values in the low single digits out of two hundred and fifty-five mean the pipeline
is faithful. A single key that disagrees while its neighbours match is a
correspondence or ownership bug at that key, not a rendering difference.

Beware comparing rasters of different aspect ratios. Resizing a non-square canvas
into a square cell produces apparent geometry error that does not exist. Match
the aspect before comparing anything.

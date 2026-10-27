# Goo and Metaballs

Three independent ways to make separate shapes behave as one substance. They are
not variations of one technique; they work at different layers and have different
limits. Choosing wrongly is usually discovered at export.

## Contents

- What the effect actually is
- Route 1, filter goo at the paint layer
- Route 2, geometry goo at the vertex layer
- Route 3, field goo at the pixel or grid layer
- Choosing
- Making goo look intentional rather than mushy

## What the effect actually is

Two shapes approaching each other should not simply overlap. A real fluid necks
between them: the surfaces bulge toward each other, meet, and the join is a
smooth waist rather than an intersection. Separating runs the same behaviour in
reverse, with a thinning bridge that snaps.

Everything below is a way to approximate that neck.

## Route 1. Filter goo, at the paint layer

Apply a blur to a group, then push alpha through a steep contrast ramp so
partially transparent regions become either solid or nothing. Two nearby blurred
shapes have overlapping soft edges, and the ramp turns that overlap into a solid
bridge.

Implementation lives in `assets/metaball-fill-boot.html`, which uses a Gaussian
blur primitive followed by a colour matrix that multiplies alpha steeply and
subtracts a constant. The blur radius sets the reach of the effect. The alpha
multiplier and offset set how tight the neck is: a higher multiplier gives a
sharper join, and the offset shifts the threshold.

Good at: many shapes at once, arbitrary shapes, no geometry work, and liquid
fills through a clip path.
Costs: it blurs everything in the group, so fine detail inside the group is lost.
It is a raster filter, so it is resolution dependent and can be slow at large
sizes. It does not export to Lottie.
Watch for: shapes that are supposed to stay separate being caught by the effect,
which is fixed by reducing the blur or increasing the alpha offset rather than by
moving the shapes.

## Route 2. Geometry goo, at the vertex layer

Deform the outlines themselves. For two outlines approaching, find the closest
pair of points between them, then displace the outline toward the other shape
with a falloff along the outline so a teardrop forms rather than a spike.

A working formulation:

```
separation = distance between the closest pair
amplitude  = k * separation * exp(-separation / L)
```

The exponential gives the behaviour that matters: no effect when far apart, a
peak at intermediate distance, and a decline as the shapes actually touch, since
by then they overlap anyway. A k near one and a half and an L near a tenth of the
shape size are reasonable starting values.

Apply the displacement with a Gaussian falloff by index distance from the closest
point, so a smooth lobe forms. Weight the whole effect by proximity in time to
the split or merge event, ramping in and out, so the deformation belongs to the
event rather than being permanently on.

Good at: precision, export compatibility, and making a split read as a peel with
the child pulling away from the parent. It is pure geometry, so it survives to
Lottie, to SVG, and to any renderer.
Costs: needs vertex-level access, so it belongs in a morph pipeline rather than
being sprinkled on afterwards. Cost is quadratic in vertex count unless the
closest-point search is strided.
Watch for: applying it to both shapes at full strength, which doubles the visual
effect. Weight the parent lower than the child, around eighty-five percent, so
the child appears to be the one doing the moving.

## Route 3. Field goo, at the pixel or grid layer

Define a scalar field where each blob contributes falling off with distance, then
draw the contour at a threshold. This is the original metaball formulation and it
is physically the most correct: merges, necks and separations all emerge from the
field rather than being modelled.

Typical contribution per blob is radius squared over distance squared, summed,
contoured at one. Marching squares over a grid produces the outline; a fragment
shader or per-pixel evaluation produces it directly.

Good at: many blobs, true topology changes, liquid behaviour that is genuinely
simulated.
Costs: needs canvas or WebGL. The contour resolution is a visible quality dial.
Does not export to Lottie, and it is the most expensive of the three at runtime.
Watch for: grid resolution too coarse, which produces faceted blobs that read as
low quality rather than as stylised.

## Choosing

| Constraint | Route |
| --- | --- |
| Must export to Lottie or plain SVG | Geometry goo, no exceptions |
| Filling a shape or wordmark with liquid | Filter goo |
| Two or three shapes with a designed split or merge | Geometry goo |
| Dozens of blobs, lava-lamp or fluid behaviour | Field goo |
| Must run cheaply on a low-end device | Filter goo with a small blur, or geometry goo |
| Fine detail must survive inside the group | Geometry goo, since filters blur everything |

## Making goo look intentional rather than mushy

- **Gate it in time.** Goo should be visible only around the event. Permanent goo
  makes everything look soft and removes the moment.
- **Keep the neck short-lived.** The bridge between two shapes is the most
  legible part of the effect and it should exist for a handful of frames, not a
  second.
- **Preserve silhouette elsewhere.** If the whole mark becomes soft, legibility
  goes and the brand asset stops being itself.
- **Pair it with timing.** A merge with event dwell and goo reads as a merge. The
  same merge at constant speed reads as an overlap, whatever the filter does.
- **Do not goo a rotation.** The effect belongs to topology change. Applying it
  to ordinary motion makes shapes look wet for no reason.

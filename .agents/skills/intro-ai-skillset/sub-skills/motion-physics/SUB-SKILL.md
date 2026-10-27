---
name: motion-physics
description: "The layer that separates an animation from an interpolation: easing that means something, stagger and follow-through, squash and stretch, anticipation, overshoot and settle springs, event dwell, secondary motion, and metaball or gooey behaviour at splits and merges. Load whenever motion looks technically correct but boring, dead, floaty or weightless, and whenever shapes need to merge or separate as one substance."
---

# Motion Physics

## Purpose

Make motion feel like something is happening to a physical object, rather than
like values changing between two states. This is the highest-value sub-skill in
the pack, because it addresses the failure that a competent implementation
produces by default.

## Preconditions

Poses exist. Either supplied keys processed by `frame-morph-engine`, or a concept
with defined states. This sub-skill adds behaviour to poses; it does not invent
them.

## The diagnosis

When someone says an animation is boring, dead, floaty, cheap or generic, the
cause is almost always one of six things, and they are checkable in order:

1. **One ease for everything.** Every element starts and stops together, so the
   whole frame is one object with no internal life.
2. **No weight.** Nothing accelerates as though it has mass. Constant-feeling
   motion reads as a slideshow with interpolation.
3. **No anticipation.** Things start from rest in the direction they end up
   going. Real motion loads before it releases.
4. **A soft landing.** Everything decelerates gently into place. Nothing arrives.
5. **No secondary motion.** Nothing responds to anything else. Parts that hang
   off a moving object do not trail, and nothing reacts to an arrival.
6. **The interesting moment is not on screen long enough.** See law five. Fix
   this before adding any effect, because it is often the entire problem.

Adding glow, grain or particles fixes none of these. It produces a busy version
of the same problem.

## The techniques

### Easing that means something

A single global ease is a starting point, not an answer. Two properties matter
more than the curve name.

**Zero velocity at both ends** for anything that starts and ends at rest.
Smootherstep, the fifth-order polynomial, gives zero first and second derivative
at both ends and is the safest global default.

**Different easing per role.** Something heavy accelerates slowly and stops hard.
Something light snaps away and drifts to a stop. Applying one curve to both makes
them the same object.

### Stagger and follow-through

Offset each element's progress through the same timeline by a small amount,
ordered by role rather than by index. Ordering by index gives a mechanical wave;
ordering by mass, size or attachment gives a body.

A working default: the primary element leads, mid-sized elements trail by a few
percent of the runtime, and small appendages trail furthest. Reverse the ordering
on the way out, so what led on the way in arrives last on the way out.

### Squash and stretch

Scale along the direction of travel and inverse-scale perpendicular to it,
proportional to speed, preserving area. Keep it small. A few percent on a heavy
element and around a tenth on a light one is enough to be felt and not seen.

The rule that keeps it from looking like a gimmick: squash follows velocity, not
time. Compute the strand's velocity at the frame and scale the effect by it, so
the deformation appears and disappears with the motion instead of running on its
own schedule.

### Anticipation

A brief move opposite to the main motion before the main motion, or a small swell
before a collapse. Ten to fifteen percent of the runtime, at a magnitude the
viewer registers without naming.

Anticipation is what makes an exit feel intentional rather than like the
animation being cancelled.

### Overshoot and settle

Arrivals need to arrive. A damped sinusoid on scale, position or rotation over
the last portion of the motion:

```
value = 1 + A * sin(2 * pi * t) * exp(-d * t) * (1 - t^3)
```

with t running zero to one across the settle window. An amplitude near five
percent and a damping near two reads as confident rather than bouncy. The final
factor forces exact settlement at the end so the animation actually stops.

Where the source frames already contain a designed overshoot, use the designer's
version rather than adding a second one. Detect it, take the amplitude from it,
and apply it as physics on the settle rather than as two separate keys.

### Event dwell

Structural moments need time. Where a shape splits, merges, changes phase or
crosses another, allocate extra time to that interval rather than passing through
it at the same speed as everything else. This is implemented in the retiming
stage of `frame-morph-engine`, and it is the difference between an event and a
flicker.

### Secondary motion

Anything attached to something that moves should lag and catch up. Anything that
receives an arrival should react to it. A mark landing can push a nearby element
slightly, a fill arriving can ripple, a heavy stop can shake the frame by one or
two pixels for a few frames.

One well-chosen secondary reaction reads as craft. Five read as noise.

## Metaballs and goo

Load `references/goo-and-metaballs.md` for the three independent implementations
and the choice between them. The summary:

- **Filter goo.** A blur followed by an alpha contrast ramp, applied to a group.
  Nearby shapes fuse. Cheap, works on anything, no geometry needed. This is how
  the bundled wordmark boot fills its letters.
- **Geometry goo.** Vertex offsets that pull two outlines toward each other near
  their closest approach, with a falloff along the outline. Precise, exports to
  Lottie because it is only geometry, and it is what makes a split read as a peel.
- **Field goo.** A scalar field sampled on a grid and contoured. Physically the
  most correct, needs canvas, and is the right answer for many blobs.

The choice is driven by delivery. Anything that must be a Lottie uses geometry
goo, because filters and canvas do not survive the export.

## Reduced motion

Every technique here has an off state, and reduced motion is not the same as no
animation. Remove oscillation, shake, flicker and glitch entirely. Keep the
transition, shorten it, and use a single ease. The user still sees the mark
arrive; they do not see it bounce.

## Handoff

Hand back: which techniques were applied and where, and the numeric values used,
because those are the dials the user will want to move. Amplitude of overshoot,
stagger spread, squash maximum and dwell multiplier are the four most commonly
adjusted.

## Common failure modes

- **Effects instead of physics.** Glow and grain on dead motion.
- **Uniform stagger by index.** A mechanical wave rather than a body.
- **Squash on a timer.** Deformation that continues after the motion stops.
- **A second overshoot on top of a designed one.** Two settles fight and read as
  a wobble.
- **Bounce everywhere.** If everything overshoots, nothing arrives. Reserve it
  for the one arrival that matters.
- **Symmetric in and out.** Reversing the timing exactly makes the exit feel like
  a rewind. Exits are usually faster, and lead with a different element.

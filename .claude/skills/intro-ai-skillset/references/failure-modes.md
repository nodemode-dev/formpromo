# Failure Modes

Defects this pack has already paid for. Each is written as symptom, cause, fix,
because the symptom is what you will actually be looking at when you need this
file. Read before debugging, because the answer is often here.

## Contents

- Motion quality: choppy, lurching, boring, collapsing, flipping, popping
- Colour and paint: gradients, ramps, preview banding, comparison artifacts
- Timing and loops: seams, freezes, inexact duration, drift
- Integration: lost theming, invisible output, an intro that never ends
- Process: altered artwork, boring results, everything looking the same

## Motion quality

### The animation is choppy or reads as stop motion

Cause: frames are being shown in sequence, or cross-faded, rather than morphed.
Fix: build correspondence between elements across frames and interpolate the
geometry. See `sub-skills/frame-morph-engine/SUB-SKILL.md`.

### The animation is smooth but lurches

Cause: runtime divided evenly across supplied keys, which are never evenly spaced
in geometry. Some intervals hold almost still while others leap.
Fix: allocate time by measured geometric change per interval, then apply one
global ease across the whole span. The velocity profile in the render gate is the
detector: two peaks with a trough between them is this defect.

### Motion is technically correct and boring

Cause: uniform easing, no stagger, no weight, no anticipation, everything landing
softly together.
Fix: `sub-skills/motion-physics/SUB-SKILL.md`. Check in order: is the interesting
moment actually on screen long enough, then is there weight, then is there
stagger, then is there an arrival. Do not add effects.

### A shape shrinks toward its centre and grows back instead of rotating

Cause: vertex correspondence chosen by raw distance to the previous key. For a
rotating shape the cheapest raw match is the non-rotating one, so every point
travels a straight line through the middle.
Fix: choose correspondence by residual after optimal rigid registration, and
decompose rotation from shape so the angle interpolates as an angle.

### A near-symmetric shape flips between frames

Cause: several cyclic offsets fit almost equally well and the chosen one implies
a large rotation.
Fix: add a penalty proportional to one minus the cosine of the implied rotation
angle, so the smallest-rotation candidate wins ties.

### One element flies across the frame while its partner sits still

Cause: greedy matching over globally sorted costs, which is locally cheap and
globally wrong.
Fix: solve the optimal one-to-one assignment.

### The final settle wobbles slowly

Cause: the source frames include a designed overshoot cel, and it landed inside
the decelerating tail of the global ease. A snap became a slow oscillation.
Fix: detect the overshoot, remove it from the key set, and reintroduce it as a
damped spring on the settle where the timing is under your control.

### A spike shoots out of an outline

Cause: corner snapping moved a resample target behind its predecessor, and a
forward-only walk emitted a vertex far from where it belonged.
Fix: re-sort the target positions after snapping, keeping their sharp flags with
them.

### A shape pops into or out of existence

Cause: an element in some frame belongs to no strand, or a visibility switch
happens at a frame where the two shapes are not actually coincident.
Fix: assert that every element in every frame is owned by exactly one strand, and
place visibility switches at frames where the geometry genuinely matches.

## Colour and paint

### Gradients look recoloured or rotated on some elements

Cause: a gradient that references another gradient inherits coordinates, units,
stops and the gradient transform. Reading only the stops through the link and the
transform from the referring element drops the inherited transform, which rotates
the gradient axis on exactly the elements that use the link.
Fix: walk the whole reference chain and take the first defined value for every
attribute. Verify by rendering the final pose and comparing against the source in
pixels.

### The colour ramp reverses for a single frame

Cause: a gradient's two endpoints interpolated independently. When one endpoint
travels much further than the other between keys, they cross, and the gradient
vector flips direction for the frames around the crossing.
Fix: decompose paint the way shape is decomposed. Interpolate midpoint, angle and
length rather than two endpoints. The angle unwraps and the length stays positive,
so the gradient cannot degenerate or flip. This defect is invisible in the
geometry and shows up only in a rendered pixel diff, which is the argument for
gating on rendered frames rather than on data.

### Colours look wrong only in the preview

Cause: a GIF preview is limited to two hundred and fifty-six colours and bands
gradients heavily.
Fix: judge colour from the video, the animation itself, or a still. Say so when
shipping a GIF.

### A comparison shows geometry error that is not there

Cause: rasters of different aspect ratios compared after being fitted into the
same square cell.
Fix: match aspect before comparing anything.

## Timing and loops

### The loop has a visible seam

Cause: the last frame is not identical to the first, or it is identical but the
velocity across the seam does not match.
Fix: require zero wrap difference, and design the return so the motion through
the seam is continuous rather than only the pose.

### A hold looks like a freeze

Cause: the hold begins while the artwork is still moving.
Fix: verify the motion decays to rest before the hold starts, and verify the hold
is measurably static.

### The duration is close but not exact

Cause: the duration was computed from intent rather than from frames.
Fix: count rendered frames and divide by the frame rate. Report both.

### A bar and the artwork drift apart

Cause: the bar is driven by a timer while the artwork is driven by a player.
Fix: derive everything from the player's current frame.

## Integration

### The theme is applied and then lost

Cause: the vector player rebuilds its output and discards classes added to its
elements.
Fix: re-apply tagging on a mutation observer as well as on load.

### The animation is invisible in the host

Cause: a zero-height container, or an inherited colour that was never set and no
default provided.
Fix: size from the container and state the aspect, and always ship a default
colour.

### The intro never goes away

Cause: no defined end state and no handoff signal.
Fix: define the end state in the brief, bake it into the animation data, and emit
a signal at the final frame.

### The user asked for no controls and controls shipped

Cause: reading a prohibition as a preference.
Fix: read prohibitions literally. No buttons, no sliders, no visible affordances.

## Process

### The user says the output altered their artwork

Treat it as a bug in the pipeline until proven otherwise, and go find it. It is
usually a parser dropping an attribute rather than a deliberate choice. Never
defend an unrequested change as an improvement.

### The user says the result is boring

Do not add effects. Work the order in `sub-skills/concept-lab/SUB-SKILL.md`:
anchor, then visibility of the idea beat, then motion physics, then the concept
itself. Adding effects to a weak idea produces a busy weak idea and costs a turn.

### Every animation the pack produces looks similar

Cause: reaching for a bundled pattern because it is bundled.
Fix: run the concept gate honestly, especially the corpus escape section. Count
families. Force candidates from orthogonal moves.

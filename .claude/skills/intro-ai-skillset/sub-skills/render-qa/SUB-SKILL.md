---
name: render-qa
description: "Prove an animation rather than describe it. Steps the piece frame by frame in headless Chromium and runs measured gates: single-frame pop detection, a velocity profile, loop-seam closure, exact duration and frame count, fidelity against supplied source artwork, and contact sheets for visual review. Load before any animation is shown to a user, and whenever motion is reported as choppy, popping, drifting or the wrong length."
---

# Render QA

## Purpose

Replace the sentence that begins "this should be smooth" with numbers. Every
claim made about an animation to a user is backed by a measurement taken from
rendered pixels.

## Preconditions

An animation exists in a playable form: an HTML file, a Lottie, or an SVG with
declarative animation. Nothing else is needed.

## Why stepping, not recording

A screen recording measures the machine as much as the animation. Stepping a
headless browser to an exact frame and capturing it measures only the animation,
gives identical results on two runs, and produces the frames that later become
the preview video for free.

This only works if the animation obeys law six and is a pure function of its
frame index. An animation driven by a wall clock cannot be stepped, and that
alone is a reason to build it the other way.

## Procedure

### 1. Render

```bash
python3 scripts/render_frames.py [file] --out ./work/pv --scale 2
```

Accepts an HTML file or a Lottie. For HTML it looks for a global seek function
and calls it per frame; for Lottie it loads the animation and steps it. Writes a
numbered image sequence.

Render at two times the delivery size. Defects that are one pixel at delivery
size are two pixels here, which is the difference between visible and not in a
diff.

### 2. Run the gates

```bash
python3 scripts/qa_motion.py ./work/pv --expect-frames 234 --fps 60
```

Load `checklists/render-gate.md` for the full list with thresholds. The five that
catch the most:

**Pop detection.** Compute the mean absolute difference between each adjacent
frame pair. A frame whose delta is more than about twice its neighbours' average
is a pop: a discontinuity the eye reads as a glitch even at sixty frames per
second. The gate is zero pops. Every pop has a cause, usually a visibility switch
at a frame where two shapes are not actually coincident, or a keyframe emitted
outside a visibility span.

**Velocity profile.** Bucket the same deltas and look at the shape. Motion that
starts at rest, accelerates, and returns to rest gives a single smooth bell. Two
peaks with a trough between them is a lurch, and it is almost always even time
allocation across unevenly spaced keys. A profile that ends above zero means the
animation stops while still moving.

**Loop closure.** For anything that loops, compare the final frame against the
first. The gate is zero difference, not small difference. A visible seam is the
most noticeable defect in a looping intro because the viewer sees it repeatedly.

**Duration and frame count.** Count the rendered frames and divide by the frame
rate. When an exact duration was requested, this is the only proof. Report frames
and rate together, since a duration is only exact relative to a rate.

**Source fidelity.** Where the animation derives from supplied artwork, render
the exact time of each source pose and compare against that artwork rendered at
the same size, comparing drawn pixels only. Low single digits out of two hundred
and fifty-five is faithful. One key disagreeing while its neighbours match is a
bug at that key.

### 3. Look at it

Automated gates catch discontinuity and timing. They do not catch ugly. Build
contact sheets and phase strips and actually look:

```bash
python3 scripts/qa_motion.py ./work/pv --sheets ./work/sheets
```

Review a strip through each phase, and look specifically at the moments the
concept depends on. A piece can pass every numeric gate and still have its
central idea illegible, because legibility is not continuity.

### 4. Encode a preview

The frames are already on disk, so a preview costs one command:

```bash
ffmpeg -y -framerate 60 -i ./work/pv/f%04d.png -c:v libx264 -pix_fmt yuv420p -crf 16 preview.mp4
```

Ship it alongside the deliverable. A user should be able to watch the animation
without opening anything.

A GIF is limited to two hundred and fifty-six colours and will band any gradient.
When shipping one, say so, and point at the video for colour judgement.

## Gate

Load `checklists/render-gate.md`. No animation is delivered, and no animation is
described as smooth, exact or seamless, until it passes.

## Handoff

Hand back: the literal gate output, the frame count and duration, the pop count,
and any threshold that was deliberately accepted rather than fixed, with a reason.

## Common failure modes

- **Describing rather than measuring.** The failure this sub-skill exists to
  prevent.
- **Comparing rasters of different aspect ratios.** Fitting a non-square canvas
  into a square cell produces apparent geometry error that is entirely an
  artifact of the comparison. Match aspect before comparing.
- **Trusting a preview thumbnail.** Small, compressed previews hide exactly the
  single-frame defects the gates are looking for.
- **Passing the gates and stopping.** Continuity is not quality. Look at it.
- **Fixing a pop by smoothing.** A pop has a cause. Averaging it away usually
  means the underlying visibility or ownership bug is still there and will show
  up somewhere else.

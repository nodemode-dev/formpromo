---
name: concept-lab
description: "Decide what the animation actually is, before any of it is built. Generates a wide slate of concepts across unrelated technique families, forces candidates that could not have been guessed from the bundled demos, and converges on one with a stated reason. Load whenever an intro needs direction, whenever the first idea is the only idea, and whenever a user calls a result boring, generic or safe."
---

# Concept Lab

## Purpose

Produce the idea. Not the treatment of an idea that was assumed, the idea itself.
This sub-skill exists because the single largest quality difference between
intros is not craft. It is whether anyone decided what the thing should be, or
whether the first plausible treatment was executed well.

## Preconditions

The brief gate has passed. You know the moment, the surface, the runtime and the
assets. Concepts that ignore the brief are not lateral thinking, they are noise.

## Why this sub-skill is adversarial toward its own pack

This pack bundles two working demos. A model that has just read them will
generate concepts that resemble them, and will experience that resemblance as
taste. It is not taste, it is proximity. Two rules follow.

**The corpus is a floor to step off, not a ceiling to reach.** Load
`references/reference-corpus.md` at the pack root to know precisely what the
demos are, so you can recognise a candidate that is quietly one of them wearing
different colours.

**Novelty is generated deliberately, not hoped for.** Divergence does not happen
by intending to be creative. It happens by applying a transformation that forces
an unfamiliar starting point. That is what `references/orthogonal-moves.md` is
for, and it is not optional reading during this phase.

## Procedure

### 1. Find the anchor

Before any concept, name the one true thing this animation could be about. Not
the brand adjectives, the specific thing. Ask, or infer and state it:

- What does this product actually do to the world? Something arrives, something
  is organised, something is compressed, connected, cut, revealed, protected,
  grown, decoded.
- What is peculiar about the artwork itself? A mark with a hole wants something
  to pass through it. A mark made of parallel strokes wants to be woven or
  combed. A closed loop wants to be filled, tied or cut. A mark with two halves
  wants them separated and rejoined.
- What does the user say about it when they are not describing a logo?

The anchor is one sentence and it is written down. A slate with no anchor
produces concepts that could belong to any product, which is the definition of
generic.

### 2. Diverge

Produce **at least eight** candidates. Fewer is not a slate, it is a preference
with decoration.

Constraints that make the slate real:

- **At least five distinct archetypes.** Load `references/technique-catalog.md`
  at the pack root for the fourteen archetypes, and
  `references/archetype-selection.md` here for the routing matrix and how to
  diverge from it. Two candidates in the same archetype count once toward this.
  Read the catalog entry for every archetype on the slate, its beats, build and
  deciding detail, rather than working from the archetype's name. Reading the
  entries widens a slate more reliably than thinking does, and the archetypes
  furthest from the obvious fit are the ones worth reading.
- **At least three candidates produced by an orthogonal move**, from
  `references/orthogonal-moves.md`. Name the move used next to the candidate, so
  the slate shows its own working.
- **At least one candidate that does not animate the logo at all.** The mark can
  arrive as a consequence, a negative space, a shadow, a residue, or the thing
  everything else was arranging itself into. This constraint alone breaks more
  ruts than any other single rule here.
- **At least one candidate that would be wrong for a competitor.** If a candidate
  works equally well for any company in the category, it is not about this
  product.
- **At least one deliberately too far.** Not to ship, to mark the edge. Slates
  without one converge early and low.

Write each candidate in the form on `assets/CONCEPTS.template.md`: a name, one
sentence of what the viewer sees, the family, the move if any, the hardest
technical part, and the risk.

Keep them short. A candidate is a sentence and a hazard, not a paragraph of
atmosphere. Eight sentences and eight hazards is a slate a human can read in
thirty seconds and react to, which is the point.

### 3. Test the slate against the gate

Load `checklists/concept-gate.md`. The gate is on the slate, not on the winner.
A slate that fails it is regenerated, not argued for.

### 4. Converge

Pick one, and name the runner-up. State the reason in terms of the anchor and the
brief, not in terms of appeal. Then state what the pick costs, because every
concept costs something: build time, risk, legibility at small size, or a
dependency on artwork that does not exist yet.

When the user is present and the decision is close, show the top three in one
short block and let them choose. Three named options with stated trade-offs is a
better use of a turn than a single option defended at length.

### 5. Write the beat sheet

The winner becomes beats before it becomes code. Each beat gets one line: what
changes, roughly how long, and what carries it. Load
`references/motion-defaults.md` at the pack root for the numbers: the corpus
three-beat split is entrance, resolution, hold, and the hold is the beat most
often omitted and the one without which the viewer never registers the mark.

Then apply the rule that comes from experience rather than theory:

**The idea beat gets the time.** Whichever beat contains the thing that makes
this concept itself, and not one of the other seven, gets roughly twice the
length of its neighbours. The reason is concrete: on the first build of the
reference demo the structural moment where the mark split and recombined was
allocated about one percent of the runtime, so it was invisible, and the result
read as an ordinary expansion. Giving that one moment room is what made it read
as an idea at all.

## Recovering from a boring result

When a user says boring, generic, safe, or that it looks like everything else,
resist the urge to add effects. Effects on a weak idea produce a busy weak idea.
Work in this order:

1. **Was there an anchor?** If the animation is not about anything, no amount of
   craft fixes it. Return to step 1.
2. **Is the interesting moment visible?** Measure it. Count the frames spent on
   the beat that carries the idea. Under about ten percent of the runtime for the
   defining moment, retiming alone can transform the result. See law five.
3. **Is the motion alive?** Uniform easing, no stagger, no weight, no anticipation
   and a soft landing produce a technically correct animation that is dead. Load
   `sub-skills/motion-physics/SUB-SKILL.md`.
4. **Only then, is the concept wrong?** If so, say so and regenerate the slate.
   That is cheaper than defending it and better received than another pass of
   polish.

## Handoff

Hand back: the anchor sentence, the slate, the gate result, the pick with its
reason and runner-up, and the beat sheet with the idea beat marked.

## Common failure modes

- **A slate of one, dressed as several.** Eight variations on the same motion with
  different colours. The family constraint exists to catch this.
- **Lateral for its own sake.** A concept that ignores the brief, the runtime or
  the surface is not brave, it is unusable. The too-far candidate is explicitly
  labelled as such and is not the default pick.
- **Atmosphere instead of mechanism.** A candidate described as elegant, premium
  and fluid has not been described. Say what moves, and what happens to it.
- **Deciding by artwork.** Letting the shape of the logo pick the concept produces
  the same three treatments across every project: it scales up, it draws itself,
  or it assembles from pieces.

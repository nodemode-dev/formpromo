# Choreography: stagger, counter-motion, layers

Rules for how several things move together. They are what to ask of a template, what to check in the stills, and what to name when a reviewer says "everything slides in from random sides". Where a scene type offers no control for a rule, choose the template that does, or say plainly in the hand-off that the film does not follow it.

## Contents

- Hero first
- Stagger patterns
- One origin
- Counter-motion
- Depth layers
- Three layers of motion
- Follow-through
- Hard lessons

## Hero first

Every moment has one hero: the thing the eye should land on. It gets the largest travel, the longest settle and the first start; everything else supports it with less travel, a shorter move and a later start, and never competes in colour. If a frame has no obvious hero, or two, it is a P0 for the reviewer: remove or demote one.

## Stagger patterns

A list scene (bento, card wall, changelog, pricing, milestones, family grid, the pills row, word-by-word type) starts its items one after another. The order is a choice:

| Order | Items start | Good for |
| --- | --- | --- |
| Reading order | Left to right, top to bottom | Lists and steps the viewer reads in turn |
| Centre out | The middle first, outward | A set with one star item |
| Wave | A diagonal or sweep across the group | Grids, walls of stills |
| Seeded random | Scattered, but the same on every render | A busy wall that should feel organic; never unseeded |
| Closest first | By distance from the thing that triggered them | A result fanning out of a click |
| Reverse | The entrance order backwards | Exits |

Rules: all items of a group share one easing and differ only in their start; the whole stagger stays inside half a second of a group (a short film or a calm character wants less), so the last item is on screen before the first has finished settling; the last item may take a touch more overshoot as punctuation; an exit is shorter than the entrance and staggers tighter. Randomness is always seeded, so the same inputs give the same order on every export.

## One origin

Pick one entrance direction for the film (from below is the safe default) and keep it. Things that come from every side read as noise. Two exceptions earn their place: the hero may arrive from the direction the story points (rightward for progress), and a seam may carry a direction of its own.

## Counter-motion

Motion against motion makes depth: while the hero moves one way, the background drifts the other way at a small fraction of its speed (about a tenth to a fifth); a shadow spreads as a card lifts and tightens as it lands; a lens push in goes with an element that scales out. Counter-motion must stay smaller than the hero's move, or it becomes the subject.

## Depth layers

For parallax use three depths with speeds in rough ratio one, a half and a fifth: foreground, middle, background. Near layers can be larger and a little soft, far layers smaller and sharp. Text scales on its own and is never pushed by the camera. On a web hero loop stay at two layers.

## Three layers of motion

Every scene that holds for more than a couple of seconds has three layers:

1. Primary: the hero's move.
2. Supporting: shadows, chips, icon reactions that arrive slightly after the primary.
3. Ambient: idle life at a tenth to a fifth of the primary's amplitude, such as a slow breathing scale, a few pixels of float, a degree or two of rotation, a highlight sweep with long pauses. Give each element its own period and phase so nothing pulses in time; cap the number of ambient elements; ambient never exceeds the primary's energy.

A held card with no ambient layer looks pasted. The scene types with moving holds already carry a slow drift; if a card still looks pasted, ask for a template whose card scenes breathe, or shorten the hold.

## Follow-through

An important move has four beats: a brief anticipation (a small counter-move or dim; skip it for very short moves), the main move, the reaction (shadows and siblings settling a few frames later) and a short stillness before the next motion. Proportions shrink with the length of the move. If a card arrives and stops dead, the reaction is missing.

## Profiles and text effects

Motion is chosen once for the kit, as data. `style.motion.profile` is `calm` (slow arrivals, no overshoot, short travel: editorial, tender), `crisp` (the film's own timing: confident, clean) or `lively` (quick arrivals, tight stagger, about 7 percent overshoot on a word: playful, urgent). `style.motion.feeling` picks one from a word (joy, surprise and urgency are lively; confidence and trust crisp; calm, elegance and tenderness calm) and `signature` scales duration, stagger, travel, drift and overshoot for a brand. An old `character` still works. One profile per film: the lint reports `profile-mixed` when scenes differ and `final-hold` when the closing shot does not rest long enough for the profile.

Two text effects, as scene params on `headline`, `statement`, `quote` and `end-card`: `highlight` sweeps an accent bar behind a phrase of the line, and `cycle` rotates a word (the line's `{}` is where it sits). Use one effect per line, and keep a rotating line to three or four words so each can be read.

## Hard lessons

- A group with a stagger over half a second feels like a loading screen.
- Random orders that are not seeded make the draft and the master differ.
- A background that drifts faster than the hero steals the shot.
- Overshoot belongs to confirmation and celebration; a sober product film or an error state gets none.

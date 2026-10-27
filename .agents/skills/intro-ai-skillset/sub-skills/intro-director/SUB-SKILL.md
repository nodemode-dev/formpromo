---
name: intro-director
description: "Primary entrypoint for building an intro, boot, splash, loading or exit animation. Owns the brief, the asset inventory, the deliverable decision, phase order, the ledgers and the completion gates, and pulls in the specialists as each phase demands. Load by default for any broad or unscoped animation request and let it route."
---

# Intro Director

## Purpose

Own the end-to-end outcome. Find out what is actually being asked for, inventory
what exists, decide what the deliverable is, sequence the phases, hold the gates,
and refuse to call the work finished on anything except a rendered and measured
artifact. Hands back the animation, the QA output, and the ledger that proves it.

## Preconditions

None. This is the entrypoint.

## Procedure

### 1. Intake, and the two questions that decide everything

Fill in `assets/BRIEF.template.md` from the pack root. Two answers change the
whole build, and both are cheap to get wrong silently.

**What is the moment?** An intro that plays once at cold start is a different
object from a loader that must survive an unknown wait, which is different again
from an outro. Get this from the user, not from the shape of the artwork.

| Moment | Defining constraint |
| --- | --- |
| Cold-start intro or boot splash | Plays once, ends, hands the screen over. Needs a defined end state and usually a skip. |
| Loader or preloader | Runs for an unknown duration. Needs a loop or an idle state that holds indefinitely without looking stuck. |
| Progress-bound loader | Bound to real progress from the host. Needs an honest mapping and a completion state. |
| Transition or state change | Bridges two screens. Its start and end must match what sits on screen either side. |
| Outro, exit or shutdown | Plays on the way out. Usually ends in nothing, and often mirrors the intro. |
| Ambient or hero loop | Never ends. The loop seam is the whole engineering problem. |
| Showcase or trailer piece | Watched deliberately, once. Can be longer and can carry narrative. |

**Where does it live?** A file dropped in a browser, an element embedded in an
existing app, a desktop shell, a repository readme, a deck, or a video. This
decides the format before any craft happens. Load
`references/deliverable-types.md` for the format decision and its consequences.

Do not begin design work with these unanswered. Ask, or state the assumption in
one line and proceed, so the user can correct it cheaply rather than after a
build.

### 2. Inventory

Run `python3 scripts/inventory_assets.py [path]` on whatever was supplied. It
reports frame sets and their ordering, vector artwork with canvas sizes, palettes
in use, raster assets, existing animations, and fonts.

The characteristic failure here is deciding a technique is impossible while its
raw material sits in the upload. A numbered set of exported cels is not a set of
stills to cross-fade; it is a motion path someone already designed. Several logo
lockups are a morph target set. A wordmark outline is a clip path waiting for
something to pour into it.

### 3. Concept, before any craft

Load `sub-skills/concept-lab/SUB-SKILL.md` and run it. Do not skip it because the
artwork suggests an obvious treatment. The obvious treatment is exactly what the
concept gate exists to test against alternatives.

The one case for skipping: the user has already specified the concept in concrete
motion terms, naming both the technique and the beats. Then record their concept
in the slate and move on.

### 4. Build

Route by what the concept needs. Most builds pull two or three of these.

| The concept needs | Load |
| --- | --- |
| Supplied cels or several logo states turned into continuous motion | `frame-morph-engine` |
| Timing, weight, character, goo, liquid, physical behaviour | `motion-physics` |
| A browser artifact, theming, embedding, a companion interface | `delivery-shell` |

Build the motion before the surrounding interface. A loading bar wrapped around a
boring animation is still a boring animation, and the bar is the element most
likely to distract from that fact.

### 5. Render and gate

Load `sub-skills/render-qa/SUB-SKILL.md`. No animation is described to the user as
smooth, exact, seamless or finished before its gates have run and their output has
been read.

### 6. Deliver

Ship the artifact, name the runtime in seconds, state the end state, and say what
is tunable. Every parameter that was a judgement call is a dial the user may want
moved. Naming three of them explicitly turns a rejection into a request.

## Gate: brief gate

Load `checklists/brief-gate.md` and pass it before any file is written.

## Ledger

Keep this and report it at the end. Yes, no, or not-needed, each with evidence or
a reason. Absent evidence, the honest entry is no.

```
Director: active
Brief:
  Moment: [type from the table]
  Surface: [where it lives]
  Runtime target: [seconds, or open-ended]
  End state: [what is on screen when it stops]
  Supplied assets: [inventory summary]
Sub-skills loaded:
  Concept lab: yes/no/not-needed, reason:
  Frame morph engine: yes/no/not-needed, reason:
  Motion physics: yes/no, reason:
  Render QA: yes/no, reason:
  Delivery shell: yes/no/not-needed, reason:
Concept:
  Candidates generated: [n]
  Families represented: [list]
  Off-corpus candidates: [n of total]
  Selected: [name] because [reason]
Gates:
  Brief gate: pass/fail
  Concept gate: pass/fail
  Render gate: pass/fail, evidence:
Measured:
  Frames rendered: [n]
  Duration: [n] seconds at [n] fps
  Pops detected: [n]
  Loop closure delta: [n] or not-a-loop
  Source fidelity: [n] or no-source
```

A phase counts as done only with implementation plus verification evidence.
Marking one done because it feels complete is the failure this ledger prevents.

## Handoff

Hand back the animation files, the runtime and end state in one line each, the
render gate output, and three named dials the user may want moved.

## Common failure modes

- **Building before briefing.** Producing a beautiful cold-start intro for
  someone who needed an indefinite loader. The artwork is not the brief.
- **Skipping the concept phase because the artwork implies a treatment.** It
  implies the first idea, which is rarely the best one and is usually the idea
  every other tool would also produce.
- **Treating the surrounding interface as the deliverable.** A status readout, a
  percentage and a glitch effect can dress up motion that has no idea in it.
  Judge the motion with the interface hidden.
- **Reporting smooth without measuring.** See law seven in the master body.

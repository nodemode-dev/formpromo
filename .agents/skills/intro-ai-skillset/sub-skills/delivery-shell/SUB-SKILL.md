---
name: delivery-shell
description: "Turn finished motion into an artifact someone can ship: a self-contained file, themed through one inherited colour so a host controller can recolour it, with reduced motion, a skip path, a defined end state, and any companion interface such as a loading bar locked to the animation frame rather than a wall clock. Load when deciding output format, embedding into an app, theming, or splitting sequences across files."
---

# Delivery Shell

## Purpose

Produce the thing that actually ships. The motion is the work; the shell is what
makes the work usable inside someone else's product without them editing it.

## Preconditions

Motion exists and has passed the render gate. Building the shell around unproven
motion means debugging two things at once.

## The embedding contract

Load `references/embedding-contract.md` for the full contract. Its core is one
decision that removes most integration friction:

**Everything visual derives from one inherited colour.** The host sets a colour
on a container, and the artwork, any gradient stops, the progress bar, the text
and the rules all follow it through currentColor. A host theme controller then
changes one value and the whole animation follows, including in themes nobody
anticipated.

This is worth the constraint it imposes. A multi-colour brand animation cannot do
it, and for those the contract becomes a small set of named custom properties
instead, with sensible defaults, documented at the top of the file.

Depth still works under a single colour. Two stroke weights at two opacities give
the same layered reading as two hues, and it survives recolouring. That is what
the bundled shell does: heavier strokes at reduced opacity behind lighter strokes
at full opacity.

## Procedure

### 1. Start from the template

Copy `assets/themed-shell.html`. It carries the theme token block, the in and out
fades, the frame-locked status readout and progress bar, the reduced motion
handling, replay on click, and the query parameter overrides for colour and
background. Strip what the brief does not need rather than building up from
nothing, because the parts most often forgotten are the ones already in it.

### 2. Wire the companion interface to the frame

Anything alongside the artwork, a bar, a percentage, a status word, a caret,
derives from the animation's current frame. Not a timer, not an interval, not a
transition.

The reason is concrete. A bar driven by a timer and an animation driven by a
player drift apart on a slow machine, so the bar reaches full while the artwork
is mid-motion, or the artwork settles while the bar sits at ninety percent. Both
read as broken. Reading the player's current frame and computing everything from
it makes the relationship exact on every machine.

Pick the frame at which the bar completes deliberately. Completing exactly as the
artwork begins its final settle makes the two feel like one event.

### 3. Handle a renderer that rebuilds the document

A vector player that rebuilds its output on every frame will discard classes
added to its elements. When the shell tags rendered elements to theme them,
re-apply the tagging on a mutation observer as well as on load, or the theme
survives only until the first repaint.

### 4. Decide the file split

One sequence, one file, unless the user asked otherwise. Two sequences in one
file force the host to seek and to know frame numbers, which is a contract the
host did not ask for. Separate files are also separately cacheable and separately
replaceable.

Name files by moment, not by technique: an opening and a closing, not a reveal
and an inhale. The host developer wiring them up thinks in moments.

### 5. Respect the prohibitions

When the brief says no controls, that means no buttons, no sliders, no visible
affordances of any kind. Autoplay and end. A single invisible click target for
replay is usually acceptable and worth confirming.

When the brief specifies an exact duration, bake the hold and the fade into the
animation data rather than into page script, so the timing is identical wherever
the file is played and survives being handed to a designer.

### 6. Define the end state

Every piece needs an answer for what is on screen at the last frame: a held pose,
nothing, a handoff to the app, or a loop seam. Undefined end states are how an
intro ends up sitting on screen forever behind a loaded app.

For a piece that dissolves, put the fade in the animation data. For a piece that
hands over, emit an event or call a callback at the final frame so the host knows
it may proceed, and document the hook in a comment at the top of the file.

## Accessibility

- Reduced motion is honoured. Remove oscillation, shake, flicker and glitch, keep
  a shortened transition. See the reduced motion section of `motion-physics`.
- A boot splash that plays on every launch has a skip control. The person who
  sees it daily is the person whose experience matters most.
- Decorative animation is hidden from assistive technology. Meaningful animation
  carries a text equivalent.
- Nothing flashes more than three times per second.

## Handoff

Hand back: the files with sizes, the runtime and end state, the theming hook in
one line, and the three most likely dials. State plainly whether the animation
loops, and what happens when it finishes.

## Common failure modes

- **A timer-driven companion element.** Drifts on slow machines. Read the frame.
- **Theming applied once at load.** Lost on the first repaint when the player
  rebuilds the document.
- **Two sequences in one file.** Forces a seeking contract on the host.
- **Controls shipped after being told not to.** Read the prohibition literally.
- **An intro with no end.** It sits on top of the app forever.
- **A hard-coded background.** Prevents embedding over anything else. Make it a
  token with a transparent option.

# Embedding Contract

What a host application needs from an intro animation, and what the animation is
allowed to assume about the host. Written as a contract because the integration
failures all come from one side assuming something the other never promised.

## Contents

- What the animation promises the host
- What the host promises the animation
- Theming through one inherited colour
- Override hooks
- Sizing
- Background
- The handoff signal
- Documenting it

## What the animation promises the host

**It fits the box it is given.** The artwork scales to its container and does not
assume a viewport. Sizing comes from the container, not from viewport units, when
the piece may be embedded rather than full screen.

**It has one theming hook, documented at the top of the file.** Either a single
inherited colour, or a short list of named custom properties with defaults. The
host should not have to read the animation to recolour it.

**It has a defined end.** Held pose, empty, handoff, or loop. The host is told
which, and for a handoff it gets a signal it can listen for.

**It does not capture input it was not given.** No document-level key handlers, no
scroll interception, no focus stealing. A click target for replay is scoped to
the animation's own container.

**It does not require a build step or a network fetch.** Everything is inline. An
intro that fails because a content delivery network is unreachable fails at the
worst possible moment, which is first launch.

**It cleans up.** Any observer, listener or scheduled callback is removable, and
the file documents how to tear it down. An intro that leaks a callback into a
long-running application is a bug the host will find much later.

## What the host promises the animation

**A container with a size.** Zero-height containers are the most common
integration failure and they look like the animation is broken.

**A colour, or nothing.** Absent a colour, the animation uses its documented
default rather than rendering invisible.

**Permission to run once.** If the host mounts and unmounts repeatedly, the
animation restarts, and that needs to be intended rather than surprising.

## Theming through one inherited colour

The strongest version of the contract. The host sets a colour on the container
and everything inside derives from it: strokes, fills, gradient stops, text, and
any companion interface.

Two consequences worth designing around.

**Depth without hue.** Layered strokes at different weights and different
opacities read as depth in any colour. Two weights with the heavier one at
around two thirds opacity behind the lighter one at full opacity reproduces a
two-tone brand look while staying monochrome and themeable.

**Gradient stops can inherit too.** Setting stop colours to the inherited colour
keeps a gradient ramp shape while allowing the hue to be replaced, which
preserves the depth ramp of the original artwork under a host theme.

When brand colour is non-negotiable, name the properties instead. Fewer than six,
each with a default, each documented in one line at the top of the file. A host
developer will read six lines. They will not read a stylesheet.

## Override hooks

Two cheap hooks make a file testable without editing it.

**Query parameters.** A colour parameter and a transparent-background parameter
let anyone preview the animation in a host theme by editing the address bar. Cost
is a few lines and it removes an entire class of back and forth.

**A global configuration object.** For hosts that inline the file, a small object
read at startup, with defaults for every key, lets them configure without
patching.

## Sizing

- The artwork sizes from its container.
- Aspect is preserved, and the file states what aspect it wants.
- A minimum legible size is stated. Detail that vanishes below a certain size
  should be known before someone puts the intro in a small panel.
- For full-screen use, viewport-relative sizing with a maximum keeps it sane on
  very large displays.

## Background

Never hard-code an opaque background as an assumption. Make it a token with a
transparent option. An animation that cannot be placed over anything else is
much less useful than one that can, and the cost of the token is one line.

## The handoff signal

For an intro that hands over to an application, the host needs to know when.
Options, in order of robustness:

1. **A callback or event at the final frame**, emitted by the animation. Exact.
2. **A documented duration** the host waits out. Simple, but drifts from reality
   if the animation is ever retimed.
3. **The host deciding on its own schedule** and removing the animation whenever
   it is ready. Requires the animation to look acceptable when cut mid-motion,
   which is worth designing for regardless, because it happens.

Design for being cut. An intro that is only coherent if watched to the end will
be interrupted, and it should degrade to a fade rather than a jump.

## Documenting it

Put a comment block at the top of the delivered file with: what the animation is,
its runtime, its end state, its theming hook, its override parameters, and its
teardown. Ten lines. It is read by the one person whose opinion determines
whether the work ships.

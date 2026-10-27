# Brief Gate

Pass this before writing any file. Each line is answered or explicitly deferred
with a stated assumption. An unanswered line is not a pass.

## The moment

- [ ] The moment is named from the table in the sub-skill body, not inferred from
      the artwork.
- [ ] The runtime is either a number in seconds or the phrase open-ended, and if
      it is open-ended the idle behaviour is described.
- [ ] The end state is stated: what is on screen at the last frame. Options are a
      held final pose, nothing, a handoff to the app, or a loop seam.
- [ ] If this is a loader, it is known whether real progress is available from
      the host or whether progress is decorative. These produce different builds
      and lying about progress is a design decision the user should make, not one
      made for them.

## The surface

- [ ] The delivery format is named: standalone HTML file, embedded element,
      Lottie for another player, image sequence, or video.
- [ ] For an embedded element, the host theming mechanism is known, or the
      default of one inherited colour is stated as an assumption.
- [ ] The number of files is explicit. Two sequences means two files unless the
      user asked for one.
- [ ] Whether a skip control is wanted is answered. A boot splash without one
      annoys the person who sees it daily.

## The assets

- [ ] `scripts/inventory_assets.py` has been run and its output read.
- [ ] Every supplied file is accounted for as raw material, reference, or
      explicitly unused.
- [ ] If a frame set was supplied, its ordering is confirmed and any duplicate or
      overshoot frames are identified before they are treated as keys.
- [ ] Missing assets that would unlock a better concept are named to the user
      rather than worked around silently.

## The constraints

- [ ] Anything the user said not to change is written down verbatim. Palettes,
      gradients, proportions and glyph shapes default to untouchable.
- [ ] Any explicit prohibition is recorded, for example no controls, no loop, no
      text, exact duration.
- [ ] Accessibility is considered: reduced motion behaviour, and whether the
      animation can be skipped or is purely decorative.

## Failure to pass

Do not proceed by guessing. Ask the smallest question that unblocks the most, or
state the assumption in one line and build against it. Building on an unstated
assumption is the expensive path, because the rebuild costs more than the
question would have.

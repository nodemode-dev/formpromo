---
name: verification
description: What to check in FormPromo before saying a kit, a template or a promo is done.
---

# Verification

- A kit is done when `kit_check` has no errors and every note is either fixed or told to the person.
- A template is done when `template_check` is valid and it builds every cut it lists from a real kit.
- A build is done when its shots cover the whole cut with no surprise drops, every claim it shows is verified (or the person accepted the ones under check), and its frames add up to the bed's length.
- A film is done when it has been looked at: preview frames at the moments that matter, and for a render, the render-deliver checks (frames exact, audio offset 0 ms, size under the limit).
- Say what you checked and what you did not. "Built" is not "rendered", and "rendered" is not "looked at".

## The ladder gate

Do not say a film is done until each rung of the review ladder in `references/brief-and-ladder.md` is recorded in the brief note with a file or sheet path: the approved brief and beat sheet, the chosen opening stills, four approved stills, the draft, the master, the scored review, the silent test. A missing rung is reported as missing, not skipped.

## The scored review

A separate read-only reviewer that has not seen the build gets the review sheets and the shot list and returns: a score out of ten per shot for readability at phone width, rhythm, continuity of shape, branding and data accuracy, and sound sync; the three worst problems with timestamps and a lever each; and the film's message in its own words from the frames alone. Fix only shots under eight and repeat for what changed. If the message differs from the promise, the film fails. Map each finding to a row of `references/motion-troubleshooting.md` and name the lever.

## Mechanical checks

- Named frames: start, either side of every seam, the middle of each hold, the last frame and the loop boundary, each at full size and about 200 pixels wide, plus a dense strip around a transition.
- Numbers on screen equal their claims; no claim under check is shown as verified; placeholder wording the build warned about is replaced or labelled.
- The motion lint, check-film and the loop export checks are run when they exist (see the tools list); each finding is fixed or waived with a reason in the brief note.
- `kit_check` has no licence notes left that the person has not heard, and the credits text beside the export lists exactly the assets the document uses.
- The silent test: muted, can a viewer say what it is in one sentence?

## Hard lessons

- A dark frame at a blur seam and a doubled image in a fast zoom were found by a human only; look beside every seam.
- Reporting scores without frames is guessing.
- A verified claim that was drafted by a tool still needs the owner's yes.

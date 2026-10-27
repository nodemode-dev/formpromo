# Motion troubleshooting

A shared vocabulary for the agent that builds and the reviewer that judges: what the viewer says, the likely cause, and the FormPromo lever that fixes it. Levers are fields and choices you can change today: `style.motion.character` (calm, steady, punchy), `style.motion.max_speed`, `style.motion.dissolve_frames`, `style.safe_area`, the template's `params` and `layouts`, the cut's bars and the features' `cuts`, the seam on a shot's `transition`, the choice of scene type, and the copy itself.

## Contents

- Symptom to fix
- Confirm before you change anything
- The hundredth viewing
- Named frames to look at
- Hard lessons

## Symptom to fix

| What the viewer says | Likely cause | Lever |
| --- | --- | --- |
| Looks robotic | Everything starts together, or every move has the same length | Stagger the group, and vary the length by role: the hero move longer, supporting ones shorter. Choose a template whose list scenes stagger. See the choreography page |
| Feels cheap or flat | Nothing settles, nothing is alive during a hold, one layer only | Choose a scene with an ambient layer or a moving hold; `character` calm for a longer settle; make the hero the only large mover |
| Too slow | Long holds on a line that reads in a second, long entrances, a low `max_speed` | Cut the bars for that beat (the feature's `cuts` bars or `min`), raise `max_speed` toward 1.4, move to `punchy` for energetic films |
| Too jarring | Fast takes above 1.4x, hard cuts stacked, linear moves, bounce on a sober product | Lower `max_speed`, cap hard cuts at a third of the seams, use a dissolve (`dissolve_frames` 7 to 12) across menu navigation, choose `calm` or `steady` |
| Too busy or distracting | More than a third of the elements moving at once, several heroes in a frame, a long stagger | Remove an element, hold one beat still, shorten the stagger group, keep one hero colour per frame |
| No personality | The default character everywhere, no signature move, copy generic | Pick one character and one entrance direction for the whole film; add a single repeated move (the same punch-in, the same wipe); put the brand's own words in the headline |
| Inconsistent feel | Scenes from templates with different characters, mixed entrance directions, mixed overshoot | One `character` for the film, one origin direction, the same spring for the same kind of thing |
| Detail lost at phone size | Text under the minimum height, small captures, labels outside the safe area | Larger type, the 9:16 layout, the `wide` flag on a feature, a zoom panel on the result, `safe_area` inside the platform's covers |
| Cuts feel off the music | A marker missed or a bed that does not end on the hit | Check markers and the cut-to-beat figures in the music-sync sub-skill; move the cut to the marker |
| The end feels abrupt | No hold on the last state, music decaying under the end card | Lengthen the final hold, rebuild the bed's ending so the music stays up under the card |
| Text appears before it can be read | Title shorter than its read time | Allow about a second for the first words plus a fraction per extra word, then the hold |
| Something pops for one frame | A seam with no overlap, an element visible before its entrance or after its exit | Look at the strip around the seam; fix the shot's `transition` in and out frames; use check-film when present |

## Confirm before you change anything

Name the shot and the moment, say which row of the table it matches, change one lever, then look at the same frames again. If two rows fit, change the one that costs the film least. Do not add effects (grain, glow, particles) as a first answer to "boring": the cause is almost always timing or hierarchy.

## The hundredth viewing

Before delivery, ask of the film as if it would be played a hundred times (a website hero, a loop, a feed autoplay):

- Purpose: does every move say something, or only decorate?
- Personality: would the brand recognise its own motion?
- Repetition: does it still work the tenth time, or does one move irritate?
- Hierarchy: is there exactly one thing to look at in each moment?
- Layers: is there a primary move, supporting moves after it and a quiet ambient layer?
- Timing: does each beat get a hit, a short stillness, then the build?

A no on purpose or hierarchy is a P0; the others are P1 unless the film is a loop, where repetition is P0.

## Named frames to look at

Look at stills at named moments, never only at an even spread: the first frame, a few frames either side of every seam, the middle of each hold, the final frame, and for loops the boundary where the end meets the start. View each at full size and again at about 200 pixels wide. For a fast move or a seam, look at a dense strip of consecutive frames (the equivalent of watching at quarter speed), because easing faults hide at normal speed. Confirm that no element shows before its entrance or after its exit, that text is whole and not overlapping, and that every number equals its claim. Measure motion at the largest difference from the start, not at the halfway point of a periodic move, where it is back at zero.

## Hard lessons

- A dark frame at a blur seam and a doubled image during a fast zoom were found only by a human; always look at the frames beside a seam.
- A loop that matches in position but not in speed stutters on repeat.
- Fast-forwarded takes read as jarring above about 1.4x.
- Fixing a strong shot to match a weak one makes both weaker.

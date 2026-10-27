# Typography and colour rules

Rules for words on screen and the colour they sit in. Many are already how the film renderer sets type; the rest are what a reviewer should check. Sizes are given as fractions of the frame's height so they hold at every aspect.

## Contents

- Size and weight
- Figures
- Emphasis
- Spacing
- Colour
- Safe areas
- Hard lessons

## Size and weight

- No text under about one and a half percent of the frame's height; labels on a phone-first film go larger. If it cannot be read in the 200 pixel wide check, it is too small.
- Hero words are large and heavy with tight tracking. A film that is one moment has a handful of words on screen, at most.
- A body line sits in the body family at a regular weight; the display family is for the hero.

## Figures

Counters, prices and timers use tabular figures, so the digits do not shift sideways as they change. Numbers appear exactly as the claim states them: no rounding, no reformatting, no added unit. A number that is a target says target; a number from example data says it is example material.

## Emphasis

One highlighted word per headline: the accent colour, an underline or a soft box that sweeps in shortly after the word lands. Never a gradient across text, and never glow on text. Emoji are never icons: they ignore the palette.

## Spacing

Gaps between large text blocks are set in absolute units, not as a fraction of a parent's font size. Line boxes leave room for descenders so a tail of a letter never touches the next line or the edge of its mask. Grids are symmetrical, with equal gaps and equal tiles.

## Colour

Roughly sixty percent base, thirty surfaces, ten hero. One hero colour, or one glow, per frame. Typed colours from the owner always win over colours sampled from a picture or a page, and the palette is the kit's: do not add a colour the style does not name. Contrast between text and its ground stays high enough to read in the phone-width check; if a label may sit on a light picture, it sits on a dark tile of its own.

## Safe areas

Keep every word and every logo in the middle band of the frame. For tall formats (9:16) keep nothing in roughly the lowest quarter, where captions and buttons cover the picture, and leave a wider margin on the side where action buttons sit. `style.safe_area` carries the margins as fractions; widen it for the tall layouts rather than shrinking type.

## Hard lessons

- Text that fits on 16:9 often collides in 1:1; check each aspect that will ship.
- A counter that shifts as it counts looks broken even when the numbers are right.
- A descender cut by a mask is the commonest typographic defect in the stills.

# Asset handling and honesty rules

What may go on screen and in the bundle, and how mixed sources are kept looking like one film.

## Contents

- Show only what is real
- Logos and marks
- Mixed sources
- Licences, channels and credits
- Reference frames
- Sound
- What FormPromo will not make
- Hard lessons

## Show only what is real

- Real data is shown with its source. Anything illustrative says so on screen, and a claim about the product never uses example data.
- A slot a template fills with its own stand-in wording, or with copy that reads as an example, is a placeholder: the build lists it and warns, and the person either supplies real copy or keeps the slot labelled as example material.
- Descriptions and captions must be true to how the film was made. No claim about speed, effort or tooling that is false.
- No real person's photo unless the person supplied it with permission. No generated faces and no downloaded meme clips: their rights and consent are unclear.

## Logos and marks

- A logo comes from a real file the person supplied, and it fills its card. If there is no file, use a neutral rounded tile with the name in text. Never redraw a third party's mark.
- A logo over footage that may be light sits on its own dark rounded tile.
- Never place two brand marks together in a way that implies a partnership. A list of integrations without supplied logos shows names only.
- Emoji are never icons. No stock icons, clip art or grey placeholder bars.

## Mixed sources

- A kit mixes captures, stills and stock. Make them read as one look through the style (one palette, one type pair) and the finish, not through edits to each file.
- Grids are symmetrical, with equal tiles and equal gaps.
- Generated-image sets (the source stays reserved in format 1) would keep one prompt shape with only the subject changing, in the final aspect ratio.
- Recompose for tall frames with the template's 9:16 layout. Cropping a wide frame cuts the product out of it.

## Licences, channels and credits

- Every asset carries its true licence, and where it is known its class: own, public domain, attribution, limited, restricted or unknown. Never write a guess; ask.
- The targets name the channels the film is published on. `kit_check` then compares each asset's `not_for` and class with them, notes a credit a licence asks for and the kit lacks, and says plainly when a music licence is unconfirmed. An unconfirmed licence is never described as fine, to the person or in the hand-off.
- Every export writes a credits text beside the film. It lists the assets the document actually uses (music, pictures, footage, logos, fonts) with their credit, licence and source, and nothing else. Hand it over in the bundle and tell the person to paste it where the platform allows.
- Third-party media is never bundled in the repository or redistributed; it lives in the person's workspace under its provider's terms.

## Reference frames

Pictures or films the owner admires are read for pace, structure and moves only: never copied wording, logos, colours or shots. Add them as assets with the role `reference` (or list them in `style.references`); they are never drawn, exported or credited. Where references disagree, name the separate looks and ask which one to take.

## Sound

Sound design is synthesised and the bed is the person's licensed music. Clicks, ticks and whooshes are not wanted in any mix; the renderer keeps them in a second muted track and they stay out of the deliverable. Hits on seams and booms are fine. The owner's white cursor is the cursor in every film; do not swap it.

## What FormPromo will not make

- A frame-locked remake of another company's launch film, or a side-by-side with it. Measure a reference for its grammar (cut times, shot lengths, text size) and make something of your own.
- A promo that implies an endorsement or partnership that does not exist.

## Hard lessons

- The sample kit's captures are the product's own; they may be shown. A stock photo may not be shipped inside a repository.
- A credits roll in the film is one format; the credits text beside the file is what the platform description needs.

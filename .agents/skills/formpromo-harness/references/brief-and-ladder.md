# Brief gate and review ladder

How a promo job runs from a vague request to a delivered bundle. The gate comes before any build; the ladder is the order of work after it. Effort goes where it pays: the opening and big changes get the most, small fixes get the least.

## Contents

- The brief gate
- The brief, field by field
- The beat sheet
- Exploring the opening
- The review ladder
- The scored review
- The silent test
- Plan table before cutaway work
- Effort, renders and versions

## The brief gate

1. Read what the person gave you (status, kit_get, kit_check). Do not ask for what the kit already says.
2. Ask for the missing essentials once, in one message of five questions or fewer, then stop and wait. The usual five: the exact words and any numbers the film may state; the master format and length; the channel it will be published on; the brand (name, colours typed as hex, fonts, logo file); what the first second should feel like.
3. Never invent a number. A request for a performance claim with no figures gets a question, or an offer of a clearly labelled demo that the film marks as example material. A statement of fact about the product is a claim with a source before it is on screen.
4. Write the brief down (below), show it with the beat sheet, and wait for a yes. No `build` call, no render and no stills before that yes.
5. After the film is delivered, offer two or three alternative scenes the person could swap in, in one line each.

A request that is already complete (kit checks clean, template and cut named, words given) skips the questions but not the beat sheet: say what you will make in one line and show the beat sheet.

## The brief, field by field

Keep it as a short note beside the kit (a text file in the kit folder is enough). Some parts hold for the brand and rarely change: the quality bar, the style, the motion character, the forbidden things (`style.never`), the self-check routine. One part changes every film.

| Field | What it holds |
| --- | --- |
| Promise | One line: what a stranger knows after watching |
| Audience and channel | Who watches, where it is published (this also fills the targets' `channels`) |
| Master and cuts | Duration, master format, derived cuts and aspects |
| Reference style | A named look in generic words ("editorial paper", "frosted glass", "calm product demo"), never a company's name or logo, never an adjective alone |
| States | The film's states with timestamps: what is on screen at each beat |
| Layers | Background, content, supporting, ambient, finish |
| Sound plan | The track, the markers the cuts sit on, the hits. Clicks, ticks and whooshes stay out of every mix |
| Never | The brand's never list, copied from `style.never` |
| Open questions | Anything still to confirm, each with a default |

## The beat sheet

A table, one row per beat: time range, what is on screen, the words (claim id or copy key), the motion that carries the eye, the music marker it sits on. It is the cheapest thing to change, so it is what the person approves. A beat with words that are not in the kit is a question, not a row.

## Exploring the opening

The first ten seconds decide whether the rest is watched. Before drafting, show two or three treatments of that opening as stills (the preview frames at the same few moments for each treatment, laid out side by side), say in a line what each trades, and let the person choose or choose yourself with a reason. Build the full film only on the chosen one. For a cutdown, reuse the chosen opening.

## The review ladder

Work in this order and record each rung (a line in the brief note with the file name or sheet path). Do not report done while a rung is empty.

1. Brief and beat sheet, approved.
2. Opening treatments as stills, one chosen.
3. Four approved stills of the chosen direction (start, a feature beat, the biggest moment, the end), looked at full size and at phone width, before any long render.
4. Draft: a quick render to judge rhythm, not sharpness (`export_film` with `blur` 1 and a low frame count first, or the review copy). Check the cuts against the music.
5. Master: the full render, once the draft's rhythm is right.
6. Independent scored review, below. Fix only the low-scoring shots and leave strong ones alone. Repeat the review on what changed until every shot scores high.
7. The silent test, below.
8. Delivery as one bundle: the film, its cutdowns, the credits text and the review sheet together, with what was checked and what was not.

## The scored review

Give the reviewer a separate, read-only pass: a fresh agent (or a fresh read of the sheets by you if none exists) that has not seen the build, working only from review sheets (contact sheets and strips, a phone-width sheet) and the document's shot list. It returns:

- A score out of ten for each shot on readability at phone width, rhythm, continuity of shape, branding and data accuracy, and sound sync.
- The three worst problems, each with a timestamp, a P0, P1 or P2 mark and the lever that fixes it (see the troubleshooting table).
- The message of the film in the reviewer's own words, written from the frames alone. If it is not the brief's promise, the film has failed whatever the scores say.

"High" means eight or more on every row. A shot below that is fixed; a shot at eight or above is left alone, because every change risks the neighbours.

## The silent test

Show the film muted, once. Ask a viewer (or the reviewer) to say what it is in one sentence. If they cannot, too much is moving: remove an element, lengthen a hold or cut a beat before adding anything.

## Plan table before cutaway work

For graphics laid over existing footage (talking-head material, a recorded demo), build nothing until the person has approved a table:

| In | Out | The line it covers | What moves on which words | Treatment | Why |
| --- | --- | --- | --- | --- | --- |

Treatment is full cutaway, a panel in empty space, or nothing. Choose the density first (light, medium, heavy) and let it set how many rows there are. Rules:

- A cutaway lasts as long as its idea, three to ten seconds.
- Leave about two seconds of the speaker between cutaways.
- Never cut away in the first second, or on a personal or emotional line.
- One idea per graphic.
- Pace follows the speech: graphics land about half a second to just over a second after the words they illustrate.

## Effort, renders and versions

- Effort levels: a small fix (a word, a colour, a hold) needs a still and a look; a changed beat needs the draft; the first seconds of a launch film get the most, with the opening treatments and the full ladder.
- Show only what the product really shows. Ask the density (how busy) before you plan.
- Tall frames are recomposed with the template's 9:16 layout, never cropped from the wide frame.
- One render at a time on a machine. Delete superseded renders and keep the current and the previous one.
- Keep a version log in the brief note. A new version replaces the old one only when the two, side by side, make the person or the reviewer prefer it.

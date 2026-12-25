---
name: building
description: Building FormPromo promo documents from a kit and a template, reading the shots, and staging them for the preview.
---

# Building

`build {kit, template, cut, track?, aspect?, stage?}` resolves the two into a promo document (`contracts/promo-document.schema.json`) and saves it beside the kit as `builds/[template]__[cut]__[track].document.json`; every export of the build takes the same name.

- `track` defaults to the kit's target for that cut, then to the first track with a bed for it. A kit with no bed for the cut builds on a silent bed (the cut's own length, 2 s bars, no markers).
- The reply lists every shot (id, scene type, start frame, frames) and the claims still under check. Read it: a missing feature means its drop order took it out of a short cut; a long shot means a fill step took the free time.
- `stage` also adds the document to the film root's `data/documents.js`, which the preview timeline plays instead of the old version data.
- An error names what is missing: a marker the bed lacks, a role no asset has, a claim that is cut, a span too short for its steps.
- The reply also lists `placeholders` and `warnings` when a slot was filled with the template's stand-in wording or with copy that reads as an example. Report each to the person; they need real copy or a visible example label before the film ships.
- Assets with the role `reference` and the style's `references` are never offered to a template and never reach the document.

The command line does the same: `./formpromo build --kit K --template T --cut C [--track X] [--stage]`, and `./formpromo render ...` renders preview frames once the film root is set up (`./formpromo film setup`, then prep.py there).

## Outputs

- `outputs` says which outputs are ready: `preview` always; `formcut`, `formvfx` and `formencoder` when their app is running or installed (each is started headless when closed).
- `export_formvfx {kit, template, cut, aspect?, out?}` has FormVFX write a real `.fvxproj`: one composition, its text slots (not its claims) as Template Controls. It refuses while FormVFX has unsaved work open; a saved, unchanged project is closed and named in the notes.
- `contact_sheet {kit, template, cut, aspect?, output: formcut|formvfx, times?}` exports, then has that app render six frames (or the times given) into one PNG. Look at it before saying a promo is right.
- `encode {kit, template, cut, aspects?, presets?, out?}` delivers: per aspect (default the kit's targets for the cut) FormCut writes the project and FormEncoder renders, encodes and verifies it (16:9 YouTube 1080p, 9:16 Instagram Reels, 1:1 Instagram feed unless `presets` says otherwise). FormCut renders on this computer, so a 30 s cut takes minutes; say so before you start. Report `verified` and each file's checks, not just that it finished.
- `build_status {kit}` lists the documents, projects, sheets and delivered files.
- `export_film {kit, template, cut, track?, aspect?, out?, frames?, blur?, sfx?}` renders the finished MP4 with FormPromo's own renderer: the takes with the camera punching in on each click, the type rising word by word, feature beats alternating between a type card and a split, the formvis ending, motion blur, and synthesised sound design under the bed (clicks, ticks and whooshes are kept as a muted second audio track, never in the mix: the owner finds them annoying). This is the film to hand over; the host projects are starting edits, and they carry the same camera moves on each take and the same rise on each line as keyframes the person can retune. Pass `frames` first and look at the stills, then render the whole cut (about 8 minutes per 30 s; `blur` 1 for a quick 2-minute check).
- `export_formcut {kit, template, cut, track?, aspect?, out?}` builds and has FormCut write a real `.fc`: the kit's media imported, one track per layer (titles, lines, insets, picture, music). The person opens it in FormCut and can change anything there. Notes in the reply name media that could not go in (an SVG logo, a take with no frames).
- `preview_frame {kit, template, cut, frames?}` stages the document for FormPromo's timeline and renders the frames you list, when the film root has its render stage. Look at the frames before saying a promo looks right.
- Every film, FormCut and FormVFX export also writes `[name].credits.txt` beside the file (the file's name without its extension) (the reply's `credits`): the assets the document uses and nothing else. It goes in the bundle.
- When an app is missing, the error says so in words; tell the person, do not retry.
- When FormVFX or FormEncoder has a window open, it asks the person once to allow FormPromo; an app FormPromo starts itself does not ask.
- Command line: `./formpromo outputs`, `./formpromo export film|formcut|formvfx --kit K --template T --cut C [--aspect 9:16] [--out folder]`, `./formpromo encode --kit K --template T --cut C [--aspects 16:9,9:16]`.

## Hard lessons

- Build only after the beat sheet has a yes; a build is cheap but a re-render is not.
- A long shot in the reply means a fill step took free time: check it against the beat sheet.
- Look at stills before the long render; `frames` first, the whole cut second.
- A build with a placeholder warning is not a finished build.

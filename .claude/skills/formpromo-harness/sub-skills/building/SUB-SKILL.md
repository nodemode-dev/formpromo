---
name: building
description: Building FormPromo promo documents from a kit and a template, reading the shots, and staging them for the preview.
---

# Building

`build {kit, template, cut, track?, aspect?, stage?}` resolves the two into a promo document (`contracts/promo-document.schema.json`) and saves it beside the kit as `builds/[cut]__[track].document.json`.

- `track` defaults to the kit's target for that cut, then to the first track with a bed for it. A kit with no bed for the cut builds on a silent bed (the cut's own length, 2 s bars, no markers).
- The reply lists every shot (id, scene type, start frame, frames) and the claims still under check. Read it: a missing feature means its drop order took it out of a short cut; a long shot means a fill step took the free time.
- `stage` also adds the document to the film root's `data/documents.js`, which the preview timeline plays instead of the old version data.
- An error names what is missing: a marker the bed lacks, a role no asset has, a claim that is cut, a span too short for its steps.

The command line does the same: `./formpromo build --kit K --template T --cut C [--track X] [--stage]`, and `./formpromo render ...` renders preview frames once the film root is set up (`./formpromo film setup`, then prep.py there).

## Outputs

- `outputs` says which outputs are ready: `preview` always, `formcut` when FormCut is running or installed (it is started headless when closed).
- `export_formcut {kit, template, cut, track?, aspect?, out?}` builds and has FormCut write a real `.fc`: the kit's media imported, one track per layer (titles, lines, insets, picture, music). The person opens it in FormCut and can change anything there. Notes in the reply name media that could not go in (an SVG logo, a take with no frames).
- `preview_frame {kit, template, cut, frames?}` stages the document for FormPromo's timeline and renders the frames you list, when the film root has its render stage. Look at the frames before saying a promo looks right.
- When FormCut is missing, the error says so in words; tell the person, do not retry. FormVFX and FormEncoder outputs come in the next release.
- Command line: `./formpromo outputs`, `./formpromo export formcut --kit K --template T --cut C [--aspect 9:16] [--out folder]`.

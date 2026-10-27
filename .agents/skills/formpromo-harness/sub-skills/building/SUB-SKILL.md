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

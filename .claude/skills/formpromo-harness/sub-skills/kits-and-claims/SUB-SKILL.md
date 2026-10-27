---
name: kits-and-claims
description: "Creating and filling a FormPromo kit: assets with licences and roles, sourced claims, copy, features with per-cut bars, style."
---

# Kits and claims

A kit is one folder with `kit.json`, its `media/`, and its `builds/`. The schema is `contracts/promo-kit.schema.json`; its rules are in `contracts/README.md`.

## Assets

- `kit_add_assets {kit, paths, licence, role?, credit?}`. Files are copied in, hashed (SHA-256), probed and thumbnailed; a file already in the kit is reported, not added twice. A take folder (with `shot.json`) or a folder of stills is one asset. `in_place` records large folders where they are.
- The licence is required and must be the true one: "Owner's image", "Pexels License", "CC BY 4.0", "GPL-3.0-only (the app)". Add `credit` when the licence asks for one.
- Add `licence_class` when you know it: `own`, `public-domain`, `attribution` (a credit is required), `limited` (free with usage limits), `restricted` or `unknown`; add `not_for` for channels the terms exclude (`social`, `web-ad`, `store`, `broadcast`, `client`, `template`). An absent class is not "own". For music, an absent or unknown class is reported as unconfirmed, and you say so to the person.
- The kit's targets may list `channels` where the film will be published. `kit_check` then warns when an asset's terms exclude one of them, when a licence asks for a credit the kit lacks, and when a music licence is unconfirmed. Clear each warning or tell the person; never describe an unknown licence as fine.
- An export writes a `.credits.txt` beside the file: the assets the document uses and nothing else, each with its credit, licence and source. Put it in the bundle.
- The role is how templates find an asset: `intro-image`, `backdrop`, `logo`, `opener-take`, `agent-session`, `agent-terminal`, `agent-setup`, `agent-exports`, `platform-still`, `wall-stills`. `template_describe` lists a template's needs.

## Claims

A claim is `{id, text, source: {kind, ref, note?}, status}`. `kind` is doc, url, code, measurement, recording or owner. `status` is verified, check (builds with a warning) or cut (kept on record, never built). Every sentence that states a fact about the product is a claim; labels and step names are `copy`.

## Features

A feature is one thing the product shows, as a take: `{id, title, sub?, claim?, take, kind?, wide?, retitle?, cuts}`. `cuts` says which films it appears in and for how long: `{master: {ideal, min, drop, grow}, c67: {bars, order}, c26: {bars}}`. Lower `drop` drops first when a cut is short; lower `grow` gains a bar first when it is long.

## Writing

`kit_set_info {kit, info}` merges top-level fields of info (a list you send replaces that list, so send the whole claims list). `kit_set_style {kit, style}` merges style: palette colours as `#rrggbb`, type families, motion (`max_speed` near 1.4).

- A claim you wrote from a site, a folder or a conversation is sent with `drafted: true`. A new drafted claim always enters with status check; the owner clears it, and only then do you set it verified and drop `drafted`.
- Colours the owner typed always win. Send a colour you sampled with `palette_origin` naming it sampled; the reply's `kept_typed` lists the ones that were not replaced.
- `style.never` holds the brand's never list (short lines in the owner's words). `style.references` and assets with role `reference` are ideas only: never shown, exported or credited, and an error if used as a take, logo or track. Read both before every brief. The whole intake is in `sub-skills/brand-intake/SUB-SKILL.md`.
- A build warns about slots a template filled with its own stand-in wording, and about copy such as "lorem ipsum", "TBD" or "your name here". Give them real copy, or keep them labelled as example material.
- What may be shown, how logos are used and what is never made are in `references/asset-handling.md`.

## Hard lessons

- A licence string is not a class: "Free" tells nothing about broadcast or client work. Ask.
- Slogans are not sources; a claim needs a document, a measurement or the owner.
- A sampled colour is a measurement of a picture, not the brand.

---
name: kits-and-claims
description: "Creating and filling a FormPromo kit: assets with licences and roles, sourced claims, copy, features with per-cut bars, style."
---

# Kits and claims

A kit is one folder with `kit.json`, its `media/`, and its `builds/`. The schema is `contracts/promo-kit.schema.json`; its rules are in `contracts/README.md`.

## Assets

- `kit_add_assets {kit, paths, licence, role?, credit?}`. Files are copied in, hashed (SHA-256), probed and thumbnailed; a file already in the kit is reported, not added twice. A take folder (with `shot.json`) or a folder of stills is one asset. `in_place` records large folders where they are.
- The licence is required and must be the true one: "Owner's image", "Pexels License", "CC BY 4.0", "GPL-3.0-only (the app)". Add `credit` when the licence asks for one.
- The role is how templates find an asset: `intro-image`, `backdrop`, `logo`, `opener-take`, `agent-session`, `agent-terminal`, `agent-setup`, `agent-exports`, `platform-still`, `wall-stills`. `template_describe` lists a template's needs.

## Claims

A claim is `{id, text, source: {kind, ref, note?}, status}`. `kind` is doc, url, code, measurement, recording or owner. `status` is verified, check (builds with a warning) or cut (kept on record, never built). Every sentence that states a fact about the product is a claim; labels and step names are `copy`.

## Features

A feature is one thing the product shows, as a take: `{id, title, sub?, claim?, take, kind?, wide?, retitle?, cuts}`. `cuts` says which films it appears in and for how long: `{master: {ideal, min, drop, grow}, c67: {bars, order}, c26: {bars}}`. Lower `drop` drops first when a cut is short; lower `grow` gains a bar first when it is long.

## Writing

`kit_set_info {kit, info}` merges top-level fields of info (a list you send replaces that list, so send the whole claims list). `kit_set_style {kit, style}` merges style: palette colours as `#rrggbb`, type families, motion (`max_speed` near 1.4).

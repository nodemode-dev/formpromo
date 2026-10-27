# contracts

The three documents FormPromo reads and writes. A kit says what a product is and what may be said about it, a template says how a promo is arranged, and a promo document is one film resolved from both, which is all an output (the preview renderer, FormCut, FormVFX) ever receives. JSON Schema 2020-12, `format_version` 1 throughout.

| File | Document | `format` |
| --- | --- | --- |
| `promo-kit.schema.json` | A kit: product info, claims with sources, copy, features, style, assets, music beds, targets | `formpromo-kit` |
| `template.schema.json` | A template, built-in or user: scenes with slot bindings, and per cut a timed sequence | `formpromo-template` |
| `promo-document.schema.json` | One resolved film: shots with frames and filled slots, the assets and claims it uses | `formpromo-document` |

Worked example, the formvis launch films of v1.0.0 written out as data: `examples/formvis-launch/kit.json`, `templates/builtin/launch-film/template.json`, and the expected document for the 26 s cut on Graphite Run, `examples/formvis-launch/c26__graphite-run.document.json` (its shot timing is v1.1.0's `data/versions.js`, so the resolver can be checked against it).

## Rules the schemas cannot say

- Field names are snake_case, as in the family catalogue. Ids are lowercase slugs; references between documents (`ref`) may keep a recording's own capitals (`C14_wall`).
- A template names no product. Product words reach it only through bindings, so the same template builds any kit. Fixed text (`{"text": ...}`) is for template wording, never for a fact about a product.
- Every sentence that states a fact about the product is a claim with a source. A claim marked `check` builds with a warning shown in FormPromo; a claim marked `cut` is never built, and binding to it is an error. A `backs` slot that a scene does not draw records which claim the scene's words rest on.
- A kit's paths are relative to the kit's folder. The example kit uses the v1.x workspace layout, so it sits at the workspace root.
- An asset without `sha256` is listed but not yet ingested; ingesting hashes it, and the hash is what a document carries.
- The `source: generated` binding is reserved: format_version 1 refuses it, so no slot is filled by generation until a later plan allows it.

## Bindings

| Form | Fills a slot with |
| --- | --- |
| `{"text": "..."}` | that wording |
| `{"from": "info.product.name"}`, `{"from": "info.copy.session_tag"}`, `{"from": "item.title", "fallback": ""}` | a kit field, or inside an `each` step the current item's field |
| `{"claim": "free"}`, `{"claim": "item.claim"}` | the claim's text, with its id and its check flag |
| `{"role": "backdrop"}`, `{"role": "item.take"}`, `"many": true` | the asset (or all assets) with that role, or the item's take |

## Timing

A cut's sequence is a list of steps, each a scene or one scene per item of a kit list (`each`). A step starts where the previous one ends unless `start_at` pins it to a bed marker (`offset_bars` moves it by whole or part bars). Between two pins, `bars` steps take their bars, `fit: item` steps take the bars each kit item gives for this cut (dropping in `drop` order and shrinking to `min` when the span is short, gaining bars in `grow` order when it is long), and `fill` steps share what is left by weight. Every boundary lands on a frame; every pinned boundary lands on its marker. Optional steps whose `requires` role the kit lacks drop out and give their time to their neighbours.

The markers are roles: a kit's bed lists, in film seconds, the moments a template may pin to. The Launch film needs `drop1` (the first drop), `turn` (where the film turns to its third act), `launch` (the biggest drop) and `close` (where the close begins).

Fill steps share whole bars (at least one each) when there is a bar of free time per fill step, and the last one takes what remains, so cuts stay on bar lines. A span may come up short by up to half a frame, which the last step in it absorbs. A feature's `order` for a cut overrides kit order in that cut. When a kit has no bed for the cut, the film is built on a silent bed: the template cut's `seconds`, 2 s bars, no markers (a template that pins to markers then refuses the kit).

## Scene types

A scene type is a renderer the preview and each host output know. The template's `type` names it; its slots and params are what that type reads. The fourteen of v1.x:

| Type | What it shows | Slots |
| --- | --- | --- |
| `plate-camera` | A picture under a slow camera (push or pan) | image |
| `app-reveal` | Pull back to the whole picture, onto the app's canvas; the window floats out on a marker; a lead, name and maker | image, take, lead, name, by |
| `feature-card` | One recorded take in a floating window with a zoom panel on the result, its title typed in, keycaps from its event log | title, sub, take |
| `card-wall` | A tilted wall of stills | title, stills |
| `headline-pills` | A lead line, a typed title and a row of pills | lead, title, pills |
| `terminal-type` | A terminal typing a setup, then a typed title | terminal, title |
| `consent` | The app's consent dialog, the click landing on a marker | backdrop, take, title, title_short, sub |
| `launch-burst` | The backdrop rushing past in layered zooms | image |
| `agent-session` | A recorded agent session sped up: terminal, app window, step chips | backdrop, take, terminal, log, tag |
| `take-card` | A span of a take as a card | title, backdrop, take |
| `export-fan` | Stills fanning out, one per aspect, with labels | backdrop, stills, labels |
| `platform-windows` | The app in a window per platform | title, sub, still, names |
| `headline` | One typed line | title |
| `end-card` | Logo, name, maker, address, licence | logo, name, by, url, licence |

Each type's own numbers (camera framings, moments in a take, which event retitles a card) come from the asset's `hints` or the item's fields, never from the template, because they belong to that one recording.

## User templates

A user template is the same document with `"origin": "user"` and, when it was duplicated, `based_on`. FormPromo keeps them apart from the built-in set, under `templates/user/<id>/` in its data folder. One is shared as a `.fptemplate` file: a zip with `template.json` at its root, its `poster.webp`, and a `media/` folder for graphics the template itself owns (never a kit's assets), stored with one fixed date and sorted keys so the same template always makes the same file.

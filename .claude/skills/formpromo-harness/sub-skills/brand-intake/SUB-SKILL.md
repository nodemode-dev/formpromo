---
name: brand-intake
description: Interviews the owner and reads their site, folder or reference frames to fill a kit's style, never list and draft claims.
---

# Brand intake

Runs once per brand, before the first brief, and again when the brand changes. It ends with a kit whose style, never list and draft claims are filled, a note of what is still open, and nothing on screen that the owner has not confirmed.

## Before you start

The person must be the owner of the brand or authorised to use it. Say so in one line and carry on; if they are not, stop and ask who is.

## Two batches of questions

Batch one (ask together, then wait): the brand and product name, who watches, what is promoted with its real address, the feeling wanted in the first second, and the one thing the motion must never do.

Batch two, only for what the first answers and the files did not settle: colours typed as hex, fonts, logo files, the maker's line, and which of the reference frames to follow when they disagree.

Where something cannot be determined, write "ask" in the open list and ask; never guess a colour, a font or a number.

## What goes where

| Finding | Where it goes |
| --- | --- |
| Colours the owner typed | `kit_set_style` palette. Typed hex always wins over any sampled colour |
| Colours read from a page's styles or sampled from a screenshot's pixels | `kit_set_style` palette with `palette_origin` set to sampled for each name. A sampled colour never replaces a typed one; the reply lists `kept_typed` |
| Fonts | `style.type`; a font that is not installed is a note, not a swap |
| The logo file | `kit_add_assets` with role `logo` and its true licence; then `info.product.logo` |
| The brand's own wording for features | `info.copy` and `info.features` (labels are copy, not facts) |
| Statements of fact drafted from the site or the folder | `info.claims` with `drafted` true, a source (kind url or doc, the address or file as `ref`) and status check |
| The never list | `style.never`, one short line each, in the owner's words |
| Films the owner admires | `kit_add_assets` with role `reference` (or listed in `style.references`); ideas only |

## Reading a site or a folder

Read the declared colours and fonts from the page's styles; confirm each colour by sampling pixels of a screenshot of the page (within a small colour distance is a match; if they disagree, the sampled one is the truth about how the brand looks and the declared one about how it is built, so ask which). Without a scraping service the same works from screenshots the person supplies. From a folder of brand files, use the guidelines document first, then the logo files, then the product copy.

Every drafted claim names where it came from. A new drafted claim always enters with status check, even if you send verified: the engine forces it. Nothing builds into a film as verified until the owner has read it and you have set it verified and removed `drafted`.

## Reference frames

Read frames for pace, number of moves per second, how long holds last and how type enters. Do not take wording, logos or colours from them. Where frames disagree, name each look in generic words and ask which to follow. Record the choice in the brief.

## Finish

Run `kit_check`. Read the notes aloud: claims under check, drafted claims, licences without a class, files not in place. State what is still open ("ask" items). Hand over to the brief gate in the harness director; every later step reads the never list and the style.

The rules set the look, not the ambition: a brand's rules say what to avoid, they do not make a film good.

## Hard lessons

- A sampled accent from a photo can drift from the owner's brand colour; typed colours win in the engine, but still say which colours were sampled.
- Taglines on a site are marketing; a claim needs a source that supports the fact, not the slogan.
- A reference film's content is not the owner's to reuse; only its grammar is.

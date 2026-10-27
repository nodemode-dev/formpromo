---
name: engine-and-contracts
description: Changing FormPromo's engine or its kit, template and promo document contracts without breaking the resolver.
---

# Engine and contracts

## Before editing

Read `backend/HASHOUT_LOG.md` (the resolver's span, fit, fill, slack and silent-bed rules) and `contracts/README.md`.

## Changing a contract

1. Edit the schema, then the README rule that explains it, in the same change.
2. Keep `format_version` 1 unless an existing valid document would stop validating; a new optional field does not bump it.
3. Validate every example: `examples/formvis-launch/kit.json`, `templates/builtin/*/template.json`, and the expected document.

## Changing the resolver

- Timing is in seconds until the last step; each boundary is rounded to a frame from its own time, and the last shot ends on the bed's frame count.
- Fitting is conform.py's `fit_cards` with its rules read from the kit (drop order, grow order, minimums). Do not special-case ids.
- Check: the 26 s Graphite Run build equals the expected document, and the twelve v1.1.0 versions compare as they did (nine identical; three masters differ by conform.py's per-track rules).

## Changing ingest, kits or templates

Assets need a licence; duplicates are found by SHA-256; built-in template ids are reserved; `.fptemplate` export stays byte-reproducible (stored entries, fixed date, sorted keys), and import accepts only `template.json`, `poster.webp` and `media/`.

## Changing outputs

`engine/outputs/` realises a promo document in a host. `base.py` has `Peer` (find an app through its URL variable, its `engine.json`, then its default port; start its engine headless through `[APP]_ENGINE` or the installed `[app]-engine`), `media_file` (takes of frames become clips through ffmpeg, cached in the kit's `builds/media`), and `plan` (the document as host-neutral layers: base and inset pictures, title and line texts, the music bed; positions in percent of the frame from its centre). An output module turns layers into its host's own project through the host's own API and never writes the host's format itself: `formcut.py` (`/api/rpc` `media.import`, `project.create`, the package route), `formvfx.py` (`command.execute` steps, Template Controls, `file.saveAs`), `formencoder.py` (`family.add` per aspect, `encode.wait`, `encode.verify`). A host FormPromo starts itself is started with that host's outside-agent policy at allow, because FormPromo is then the only client; a host the person runs asks them. Add a host as one module and one entry in `OUTPUTS`. Check: export the probe kit in 16:9 and 9:16, reopen the file in the host and look at its frames.

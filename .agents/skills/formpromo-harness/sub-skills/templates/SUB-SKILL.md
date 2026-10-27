---
name: templates
description: Choosing, reading, duplicating, editing, exporting and importing FormPromo templates, built in and user-made.
---

# Templates

A template names no product: every word and picture reaches it through slot bindings to the kit. The schema is `contracts/template.schema.json`; the timing model and the scene types are in `contracts/README.md`.

## Choosing

`template_list`, then `template_describe` for the candidates. Match the brief to the cuts (lengths), aspects, and needs (markers, roles, lists). `references/templates.md` summarises the built-in ones.

## Changing

- Built-in templates never change. `template_duplicate {source, id, name}` makes a user template with `based_on`.
- `template_update {template, document}` replaces a user template's whole document and asks the person every time. Read it with `template_describe`, change what is needed, send it back whole, then `template_check`.
- `template_create` makes a blank one-scene template to grow from.

## Sharing

`template_export` writes a `.fptemplate` (the same bytes every time for the same template). `template_import` adds one as a user template; with `replace` it overwrites a user template of the same id and asks every time. A file that holds anything but `template.json`, `poster.webp` and `media/`, or a generated slot, is refused.

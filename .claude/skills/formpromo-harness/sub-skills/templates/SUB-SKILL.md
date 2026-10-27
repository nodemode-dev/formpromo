---
name: templates
description: Choosing, reading, duplicating, editing, exporting and importing FormPromo templates, built in and user-made.
---

# Templates

A template names no product: every word and picture reaches it through slot bindings to the kit. The schema is `contracts/template.schema.json`; the timing model and the scene types are in `contracts/README.md`.

## Choosing

`template_list`, then `template_describe` for the candidates. Match the brief to the cuts (lengths), aspects, and needs (markers, roles, lists). `references/templates.md` summarises the built-in ones.

## Reading a template as a director

Before choosing, check what the template does with its motion against `references/motion-choreography.md` (stagger orders, one origin, three layers), `references/pacing.md` (holds and shares) and `references/typography.md` (sizes, figures, emphasis). A template that cannot meet a rule is fine if the brief does not need it; say which rule it does not follow. Look at its 9:16 layout when tall formats ship.

## Changing

- Built-in templates never change. `template_duplicate {source, id, name}` makes a user template with `based_on`.
- `template_update {template, document}` replaces a user template's whole document and asks the person every time. Read it with `template_describe`, change what is needed, send it back whole, then `template_check`.
- `template_create` makes a blank one-scene template to grow from.

## Sharing

`template_export` writes a `.fptemplate` (the same bytes every time for the same template). `template_import` adds one as a user template; with `replace` it overwrites a user template of the same id and asks every time. A file that holds anything but `template.json`, `poster.webp` and `media/`, or a generated slot, is refused.

## Hard lessons

- A template's fallback wording is a stand-in: the build lists it as a placeholder. Fill the slot or label it.
- Duplicating is cheaper than patching a built-in; the built-in never changes.
- A template that pins to a marker the kit's bed lacks fails at build; read `needs` first.

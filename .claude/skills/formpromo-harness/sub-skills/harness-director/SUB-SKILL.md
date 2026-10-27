---
name: harness-director
description: Entry point for any promo job in FormPromo; orients, sizes the job and routes to kits, templates, building and checks.
---

# Harness director

## Orient first

1. `status`: the version, where kits and user templates live, and what exists.
2. `kit_list` and `template_list`. If the person named a kit or template, `kit_get` or `template_describe` it.
3. Say in one line what you are about to make (template, cut, track) before changing anything.

## The loop

1. Kit: create or pick one, add what the person gave you (kits-and-claims). Ask for licences and sources you do not have; never fill them in.
2. Template: pick the one that fits the brief (templates). A built-in template is never edited; duplicate it when the person wants changes.
3. Check: `kit_check` until there are no errors. Read the notes aloud to the person: files not in place, claims under check.
4. Build: `build` for each cut the person wants (building). Report the shots and any claim still under check.
5. Verify before you say done (verification).

## Sizing

One cut of one template from a kit that already checks clean is a few calls. A new kit from loose files, with claims to source, is a conversation: list what is missing and ask once, in one message, rather than one question per call.

## When something refuses

A refused tool says why in words. Consent refusals and an engine that is not answering are handled in session-and-connection. A build that needs markers, roles or lists the kit lacks names them; add them or pick a template that needs less.

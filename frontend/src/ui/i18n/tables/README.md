# Language tables

FormPromo ships in English only. This folder is where a language's table goes, in the family's format:

- One file per language, named by its code from `../langs.ts` (`es.json`, `fr-CA.json`).
- Each key is the exact English text the window shows, and each value is that text in the language. A trailing `...` or `:` is set aside before lookup, so "Save As..." and "Save As" share one entry.
- A missing key shows the English, so a table can be partial.
- A regional table (`fr-CA`) falls back to its parent (`fr`) through `LANG_PARENT`.

To add a language, add its code and its own name to `LANG_CODES` and `LANG_NAMES` in `../langs.ts` and put its table here. `ui/i18n.ts` loads it lazily, and the page translator changes text nodes and the `title`, `aria-label` and `placeholder` attributes in place, skipping text the person named (kit, template and file names, the terminal).

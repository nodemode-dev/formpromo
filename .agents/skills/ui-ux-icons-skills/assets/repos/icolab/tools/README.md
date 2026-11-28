# tools/build-data.mjs

Regenerates the icon corpus in `../public/data/`. Run in a Node environment.

```bash
npm install @iconify-json/lucide @iconify-json/tabler @iconify-json/ph \
  @iconify-json/bi @iconify-json/heroicons @iconify-json/iconoir \
  @iconify-json/solar @iconify-json/bx @iconify-json/mynaui \
  @lobehub/icons-static-svg lucide-static
# optional: drop your custom set's index.ts here as custom-index.ts to include it
node build-data.mjs
cp out/*.json ../public/data/
```

Files:
- `build-data.mjs` - normalizes every icon to `[name, body, w, h, style, category, tags]`
  with a `currentColor` body; writes one JSON per set + `manifest.json`.
- `classify.mjs` - keyword category classifier (~28 categories) applied to all
  sets except the brand marks set (`customized`).
- `custom-categories.json` - the original category labels for the brand marks set
  (extracted from the source viewer), keyed by icon name.
- `custom-keep.json` - the 139 icon names the brand marks set keeps (the ones
  whose path data matches a LobeHub or Lucide icon); every other icon in
  `custom-index.ts` is skipped.

Lucide tags come from `lucide-static/tags.json` when that package is installed.
Edit the `SETS` array in `build-data.mjs` to add/remove sets.

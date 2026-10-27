---
name: uiux-theme-kit-authoring
description: "Author or edit theme kits: write/modify theme.json and generate all seven kit files (tokens.css, glass.css, background.js, icons.js, demo.html, AGENT_README.md) headlessly with build_kit.mjs, or via the themeanizor GUI. Use for designing themes, changing an existing kit, or producing kit files from a spec."
---

# Theme Kit Authoring

## Purpose

Create and evolve themes as data. The single document is `theme.json`
(themeanizor's ThemeSpec); everything else is generated from it. This
sub-skill bundles the actual v1.1.3 exporters compiled to a standalone
script, so full kits can be produced in any sandbox without the GUI.

## The generator

```bash
node scripts/build_kit.mjs spec.json outdir/            # full 7-file kit
node scripts/build_kit.mjs spec.json outdir/ --only tokens.css,glass.css
node scripts/build_kit.mjs --defaults outdir/           # kit from defaults
node scripts/build_kit.mjs --print-spec > spec.json     # default spec to edit
node scripts/build_kit.mjs - outdir/ < spec.json        # spec on stdin
```

- `scripts/kitgen.mjs` is themeanizor v1.1.3's `engine/export/*` plus
  `spec.ts` bundled to plain ESM (esbuild). Verified by regenerating the
  bundled orange-hollow kit from its theme.json: tokens.css and
  AGENT_README.md byte-identical; the other files differ only by v1.1.3
  additions (the `enabled` gate, custom patterns/shapes, image layer,
  `.tz-btn` nowrap, newer glyphs).
- **Partial specs are first-class.** The script runs `migrateSpec`, the same
  deep merge the app uses: objects merge over defaults, arrays and scalars
  replace. `{"meta":{"name":"x"},"colors":{"accent":"#22c55e"}}` is a valid
  complete input.
- Regenerate instead of hand-editing generated files. If a generated file
  must be patched (rare), record why; the next regeneration will erase it.

## Workflow

1. Load `references/theme-spec.md` and author or edit `theme.json`. Start
   from `--print-spec`, an existing kit's theme.json, or the bundled
   orange-hollow spec.
2. Generate with `build_kit.mjs`; open `demo.html` to judge the result
   (serve the outdir; the file is fully self-contained).
3. Iterate on the spec, not the outputs. Name things: `meta.name` drives
   the slug and file headers.
4. For icon defaults and custom glyphs inside the theme, coordinate with
   `uiux-icon-librarian` (its `pack --format customGlyphs` emits entries
   that paste straight into `icons.customGlyphs`).
5. When the user wants to design visually instead, hand to
   `uiux-app-runner-mcp` to boot the themeanizor GUI (port 5180), then
   continue here with the exported kit.

Load `references/glass-recipe.md` when the user asks how the glass works,
wants a variant material, or something renders wrong (rim, sheen, blur).

## Design guidance while authoring

- Dark-first: keep `colors.bg` near-black; `bloom` adds accent corner glow
  (0 to 0.2). Contrast for accent-on-accent text is derived automatically.
- Glass legibility: heavy `blur` plus high `saturate` reads premium on busy
  backdrops; near-zero blur (the orange-hollow look) reads sharp and flat.
  `rimTop > rimMid > rimBottom` sells the top-lit hairline.
- Custom glyph names override builtins: naming a glyph `download` reskins
  every download icon in the app chrome and the exports.
- `stage.elements` places the specimen panels, media frames, and custom
  panels that demo.html reproduces at exact positions; use it to stage the
  acceptance layout, not as an app scene graph.
- `blob:` srcs cannot survive export; use URLs or data: URIs (the GUI caps
  embeds at 8MB images / 12MB audio / 20MB video, background image 2.5MB).

## Common failure modes

- Editing tokens.css by hand and losing the change on regeneration.
- Writing a full spec from memory with misspelled fields (they are silently
  ignored by the merge); copy field names from `references/theme-spec.md`.
- Setting `icons.colorMode: "custom"` and forgetting `icons.custom`.
- Custom background pattern paths not authored on a 24x24 grid (they render
  scaled oddly; see `uiux-interactive-background`).

## Final response

Report the spec deltas (paths changed and values), the generation command
and file sizes, how demo.html was checked, and where the kit was saved
(folder, kit library, or zip).

# form-motiongraphic source map

Every file from the seven sources, where it lives in this pack, and what changed on the way in. This is the FormPromo edition: the five MIT sources were pulled in and tailored for FormPromo and the Form family; the two owner sources (intro-ai-skillset and ui-ux-icons-skills) were deduplicated against the standalone skills already in this repository and are routed to, not copied. Files that changed form (bundles, the sound bank, merged docs, re-encoded media) are recorded here so the original can be rebuilt exactly.

## Contents

- Sources
- How to read the mapping
- intro-ai-skillset
- ui-ux-icons-skills
- lottiefiles motion-design-skill
- howseen-ai claude-motion-design
- Barty-Bart motion-graphics
- charlie947 motion-graphics-skills
- haidrrrry claude-remotion-skill
- Pack files added or rewritten for FormPromo
- Left out (routed to the standalone skills)
- Bundles
- Sound bank
- Media conversions
- Media kept (owner's allowance)
- Left out (media)
- Archives recorded but not shipped
- Upstream dotfiles
- Licences and credits

## Sources

| Source | Origin | Version | Upstream files | Licence |
| --- | --- | --- | --- | --- |
| intro-ai-skillset | attached `.skill` file (owner's skill) | 1.0.0 | 59 | per its frontmatter; routed to `.claude/skills/intro-ai-skillset`, not copied |
| ui-ux-icons-skills | owner's installed skill | synced copy | 156 | per bundled repo licences; routed to `.claude/skills/ui-ux-icons-skills`, not copied |
| lottiefiles/motion-design-skill | https://github.com/lottiefiles/motion-design-skill | commit `f9a8a041b851` (2026-05-18) | 20 | MIT, Copyright (c) 2025 LottieFiles |
| howseen-ai/claude-motion-design | https://github.com/howseen-ai/claude-motion-design | commit `3d90d349ef3f` (2026-10-02) | 24 | MIT, Copyright (c) 2026 Howseen AI (Raphaël Aubry) |
| Barty-Bart/motion-graphics | https://github.com/Barty-Bart/motion-graphics | commit `3d83d987d658` (2026-10-13) | 160 | MIT, Copyright (c) 2026 Bart |
| charlie947/motion-graphics-skills | https://github.com/charlie947/motion-graphics-skills | commit `229022ebca76` (2026-10-11) | 35 | MIT, Copyright (c) 2026 Charlie Hills |
| haidrrrry/claude-remotion-skill | https://github.com/haidrrrry/claude-remotion-skill | commit `1dcbe5e3fc6c` (2026-08-12) | 33 | MIT, Copyright (c) 2025 haidrrrry |

## How to read the mapping

Paths on the left are upstream paths relative to the source root. Paths on the right are pack paths relative to the pack root. Treatments: **as is** (byte-identical copy), **renamed** (SKILL.md to SUB-SKILL.md, with `name` set to the folder), **text-cleaned** (em dashes replaced, emoji removed, and tag-shaped text turned into square-bracket placeholders, element names, markdown headings or snippet pointers), **merged** (one section in a combined reference, headed with the upstream path), **bundled** (stored verbatim in a FORM-BUNDLE text file), **banked** (byte range of the sound bank), **re-encoded** (see Media conversions). Treatments added for FormPromo: **tailored for FormPromo** (an In FormPromo section at the top, or an inline note, applying FormPromo's standing rules; upstream wording otherwise kept), **routed to the standalone skill** (the file is the owner's intro-ai-skillset or ui-ux-icons-skills, already in `.claude/skills`; the Pack column then names the standalone path), **left out (media)** (footage, music, stock or rendered output that nothing in the pack reads; none was left out, see Media kept) and **kept as royalty-free media** (the owner's allowance for this skill).

## intro-ai-skillset

| Upstream | Pack | Treatment |
| --- | --- | --- |
| `SKILL.md` | `.claude/skills/intro-ai-skillset/SKILL.md` | routed to the standalone skill, not copied |
| `assets/BRIEF.template.md` | `.claude/skills/intro-ai-skillset/assets/BRIEF.template.md` | routed to the standalone skill, not copied |
| `assets/CONCEPTS.template.md` | `.claude/skills/intro-ai-skillset/assets/CONCEPTS.template.md` | routed to the standalone skill, not copied |
| `assets/metaball-fill-boot.html` | `.claude/skills/intro-ai-skillset/assets/metaball-fill-boot.html` | routed to the standalone skill, not copied |
| `assets/themed-shell.html` | `.claude/skills/intro-ai-skillset/assets/themed-shell.html` | routed to the standalone skill, not copied |
| `evals.json` | `.claude/skills/intro-ai-skillset/evals.json` | routed to the standalone skill, not copied |
| `reference/INDEX.md` | `.claude/skills/intro-ai-skillset/reference/INDEX.md` | routed to the standalone skill, not copied |
| `reference/catalog/assembly.html` | `.claude/skills/intro-ai-skillset/reference/catalog/assembly.html` | routed to the standalone skill, not copied |
| `reference/catalog/index.html` | `.claude/skills/intro-ai-skillset/reference/catalog/index.html` | routed to the standalone skill, not copied |
| `reference/catalog/material.html` | `.claude/skills/intro-ai-skillset/reference/catalog/material.html` | routed to the standalone skill, not copied |
| `reference/catalog/not-intros.html` | `.claude/skills/intro-ai-skillset/reference/catalog/not-intros.html` | routed to the standalone skill, not copied |
| `reference/catalog/own-work.html` | `.claude/skills/intro-ai-skillset/reference/catalog/own-work.html` | routed to the standalone skill, not copied |
| `reference/catalog/reveal.html` | `.claude/skills/intro-ai-skillset/reference/catalog/reveal.html` | routed to the standalone skill, not copied |
| `reference/catalog/type-character.html` | `.claude/skills/intro-ai-skillset/reference/catalog/type-character.html` | routed to the standalone skill, not copied |
| `reference/own-work/boot_formdamn-wordmark.html` | `.claude/skills/intro-ai-skillset/reference/own-work/boot_formdamn-wordmark.html` | routed to the standalone skill, not copied |
| `reference/own-work/boot_formhub-wordmark.html` | `.claude/skills/intro-ai-skillset/reference/own-work/boot_formhub-wordmark.html` | routed to the standalone skill, not copied |
| `reference/own-work/boot_formimdb-wordmark.html` | `.claude/skills/intro-ai-skillset/reference/own-work/boot_formimdb-wordmark.html` | routed to the standalone skill, not copied |
| `reference/own-work/boot_formnodal-wordmark-skip-button.html` | `.claude/skills/intro-ai-skillset/reference/own-work/boot_formnodal-wordmark-skip-button.html` | routed to the standalone skill, not copied |
| `reference/own-work/boot_sonny-wordmark.html` | `.claude/skills/intro-ai-skillset/reference/own-work/boot_sonny-wordmark.html` | routed to the standalone skill, not copied |
| `reference/own-work/icon-close_final.html` | `.claude/skills/intro-ai-skillset/reference/own-work/icon-close_final.html` | routed to the standalone skill, not copied |
| `reference/own-work/icon-open_final.html` | `.claude/skills/intro-ai-skillset/reference/own-work/icon-open_final.html` | routed to the standalone skill, not copied |
| `reference/own-work/icon-source-frames-white.svg` | `.claude/skills/intro-ai-skillset/reference/own-work/icon-source-frames-white.svg` | routed to the standalone skill, not copied |
| `reference/own-work/icon-source-frames/simplicity_icon-ani_frame-001.svg` | `.claude/skills/intro-ai-skillset/reference/own-work/icon-source-frames/simplicity_icon-ani_frame-001.svg` | routed to the standalone skill, not copied |
| `reference/own-work/icon-source-frames/simplicity_icon-ani_frame-002.svg` | `.claude/skills/intro-ai-skillset/reference/own-work/icon-source-frames/simplicity_icon-ani_frame-002.svg` | routed to the standalone skill, not copied |
| `reference/own-work/icon-source-frames/simplicity_icon-ani_frame-003.svg` | `.claude/skills/intro-ai-skillset/reference/own-work/icon-source-frames/simplicity_icon-ani_frame-003.svg` | routed to the standalone skill, not copied |
| `reference/own-work/icon-source-frames/simplicity_icon-ani_frame-004.svg` | `.claude/skills/intro-ai-skillset/reference/own-work/icon-source-frames/simplicity_icon-ani_frame-004.svg` | routed to the standalone skill, not copied |
| `reference/own-work/icon-source-frames/simplicity_icon-ani_frame-005.svg` | `.claude/skills/intro-ai-skillset/reference/own-work/icon-source-frames/simplicity_icon-ani_frame-005.svg` | routed to the standalone skill, not copied |
| `reference/own-work/icon-source-frames/simplicity_icon-ani_frame-006.svg` | `.claude/skills/intro-ai-skillset/reference/own-work/icon-source-frames/simplicity_icon-ani_frame-006.svg` | routed to the standalone skill, not copied |
| `reference/own-work/icon-source-frames/simplicity_icon-ani_frame-007.svg` | `.claude/skills/intro-ai-skillset/reference/own-work/icon-source-frames/simplicity_icon-ani_frame-007.svg` | routed to the standalone skill, not copied |
| `reference/own-work/icon-source-frames/simplicity_icon-ani_frame-008.svg` | `.claude/skills/intro-ai-skillset/reference/own-work/icon-source-frames/simplicity_icon-ani_frame-008.svg` | routed to the standalone skill, not copied |
| `reference/own-work/icon-source-frames/simplicity_icon-ani_frame-009.svg` | `.claude/skills/intro-ai-skillset/reference/own-work/icon-source-frames/simplicity_icon-ani_frame-009.svg` | routed to the standalone skill, not copied |
| `reference/own-work/icon-source-frames/simplicity_icon-ani_frame-010.svg` | `.claude/skills/intro-ai-skillset/reference/own-work/icon-source-frames/simplicity_icon-ani_frame-010.svg` | routed to the standalone skill, not copied |
| `reference/own-work/icon-source-frames/simplicity_icon-ani_frame-011.svg` | `.claude/skills/intro-ai-skillset/reference/own-work/icon-source-frames/simplicity_icon-ani_frame-011.svg` | routed to the standalone skill, not copied |
| `references/failure-modes.md` | `.claude/skills/intro-ai-skillset/references/failure-modes.md` | routed to the standalone skill, not copied |
| `references/motion-defaults.md` | `.claude/skills/intro-ai-skillset/references/motion-defaults.md` | routed to the standalone skill, not copied |
| `references/reference-corpus.md` | `.claude/skills/intro-ai-skillset/references/reference-corpus.md` | routed to the standalone skill, not copied |
| `references/technique-catalog.md` | `.claude/skills/intro-ai-skillset/references/technique-catalog.md` | routed to the standalone skill, not copied |
| `scripts/build_catalog.py` | `.claude/skills/intro-ai-skillset/scripts/build_catalog.py` | routed to the standalone skill, not copied |
| `scripts/extract_reference.py` | `.claude/skills/intro-ai-skillset/scripts/extract_reference.py` | routed to the standalone skill, not copied |
| `scripts/inventory_assets.py` | `.claude/skills/intro-ai-skillset/scripts/inventory_assets.py` | routed to the standalone skill, not copied |
| `scripts/qa_motion.py` | `.claude/skills/intro-ai-skillset/scripts/qa_motion.py` | routed to the standalone skill, not copied |
| `scripts/render_frames.py` | `.claude/skills/intro-ai-skillset/scripts/render_frames.py` | routed to the standalone skill, not copied |
| `scripts/svg_frames.py` | `.claude/skills/intro-ai-skillset/scripts/svg_frames.py` | routed to the standalone skill, not copied |
| `scripts/vector_morph.py` | `.claude/skills/intro-ai-skillset/scripts/vector_morph.py` | routed to the standalone skill, not copied |
| `sub-skills/concept-lab/SUB-SKILL.md` | `.claude/skills/intro-ai-skillset/sub-skills/concept-lab/SUB-SKILL.md` | routed to the standalone skill, not copied |
| `sub-skills/concept-lab/checklists/concept-gate.md` | `.claude/skills/intro-ai-skillset/sub-skills/concept-lab/checklists/concept-gate.md` | routed to the standalone skill, not copied |
| `sub-skills/concept-lab/references/archetype-selection.md` | `.claude/skills/intro-ai-skillset/sub-skills/concept-lab/references/archetype-selection.md` | routed to the standalone skill, not copied |
| `sub-skills/concept-lab/references/orthogonal-moves.md` | `.claude/skills/intro-ai-skillset/sub-skills/concept-lab/references/orthogonal-moves.md` | routed to the standalone skill, not copied |
| `sub-skills/delivery-shell/SUB-SKILL.md` | `.claude/skills/intro-ai-skillset/sub-skills/delivery-shell/SUB-SKILL.md` | routed to the standalone skill, not copied |
| `sub-skills/delivery-shell/references/embedding-contract.md` | `.claude/skills/intro-ai-skillset/sub-skills/delivery-shell/references/embedding-contract.md` | routed to the standalone skill, not copied |
| `sub-skills/frame-morph-engine/SUB-SKILL.md` | `.claude/skills/intro-ai-skillset/sub-skills/frame-morph-engine/SUB-SKILL.md` | routed to the standalone skill, not copied |
| `sub-skills/frame-morph-engine/references/morph-pipeline.md` | `.claude/skills/intro-ai-skillset/sub-skills/frame-morph-engine/references/morph-pipeline.md` | routed to the standalone skill, not copied |
| `sub-skills/intro-director/SUB-SKILL.md` | `.claude/skills/intro-ai-skillset/sub-skills/intro-director/SUB-SKILL.md` | routed to the standalone skill, not copied |
| `sub-skills/intro-director/checklists/brief-gate.md` | `.claude/skills/intro-ai-skillset/sub-skills/intro-director/checklists/brief-gate.md` | routed to the standalone skill, not copied |
| `sub-skills/intro-director/references/deliverable-types.md` | `.claude/skills/intro-ai-skillset/sub-skills/intro-director/references/deliverable-types.md` | routed to the standalone skill, not copied |
| `sub-skills/motion-physics/SUB-SKILL.md` | `.claude/skills/intro-ai-skillset/sub-skills/motion-physics/SUB-SKILL.md` | routed to the standalone skill, not copied |
| `sub-skills/motion-physics/references/goo-and-metaballs.md` | `.claude/skills/intro-ai-skillset/sub-skills/motion-physics/references/goo-and-metaballs.md` | routed to the standalone skill, not copied |
| `sub-skills/render-qa/SUB-SKILL.md` | `.claude/skills/intro-ai-skillset/sub-skills/render-qa/SUB-SKILL.md` | routed to the standalone skill, not copied |
| `sub-skills/render-qa/checklists/render-gate.md` | `.claude/skills/intro-ai-skillset/sub-skills/render-qa/checklists/render-gate.md` | routed to the standalone skill, not copied |

## ui-ux-icons-skills

| Upstream | Pack | Treatment |
| --- | --- | --- |
| `SKILL.md` | `.claude/skills/ui-ux-icons-skills/SKILL.md` | routed to the standalone skill, not copied |
| `assets/repos/icolab/BUILD_NOTES.md` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/BUILD_NOTES.md` | routed to the standalone skill, not copied |
| `assets/repos/icolab/HANDOFF_CONTEXT.md` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/HANDOFF_CONTEXT.md` | routed to the standalone skill, not copied |
| `assets/repos/icolab/LICENSES.md` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/LICENSES.md` | routed to the standalone skill, not copied |
| `assets/repos/icolab/README.md` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/README.md` | routed to the standalone skill, not copied |
| `assets/repos/icolab/icolab` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/icolab` | routed to the standalone skill, not copied |
| `assets/repos/icolab/icolab.bat` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/icolab.bat` | routed to the standalone skill, not copied |
| `assets/repos/icolab/icolab_oc_install` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/icolab_oc_install` | routed to the standalone skill, not copied |
| `assets/repos/icolab/icolab_oc_install.bat` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/icolab_oc_install.bat` | routed to the standalone skill, not copied |
| `assets/repos/icolab/index.html` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/index.html` | routed to the standalone skill, not copied |
| `assets/repos/icolab/mcp/README.md` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/mcp/README.md` | routed to the standalone skill, not copied |
| `assets/repos/icolab/mcp/icolab_mcp` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/mcp/icolab_mcp` | routed to the standalone skill, not copied |
| `assets/repos/icolab/mcp/icolab_mcp_install` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/mcp/icolab_mcp_install` | routed to the standalone skill, not copied |
| `assets/repos/icolab/mcp/requirements.txt` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/mcp/requirements.txt` | routed to the standalone skill, not copied |
| `assets/repos/icolab/mcp/server.py` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/mcp/server.py` | routed to the standalone skill, not copied |
| `assets/repos/icolab/mcp/test_client.py` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/mcp/test_client.py` | routed to the standalone skill, not copied |
| `assets/repos/icolab/package.json` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/package.json` | routed to the standalone skill, not copied |
| `assets/repos/icolab/public/data/DATA_RESTORE.md` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/public/data/DATA_RESTORE.md` | routed to the standalone skill, not copied |
| `assets/repos/icolab/public/data/manifest.json` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/public/data/manifest.json` | routed to the standalone skill, not copied |
| `assets/repos/icolab/public/data/set-bi.json.gz` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/public/data/set-bi.json.gz` | routed to the standalone skill, not copied |
| `assets/repos/icolab/public/data/set-bx.json.gz` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/public/data/set-bx.json.gz` | routed to the standalone skill, not copied |
| `assets/repos/icolab/public/data/set-customized.json.gz` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/public/data/set-customized.json.gz` | routed to the standalone skill, not copied |
| `assets/repos/icolab/public/data/set-heroicons.json.gz` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/public/data/set-heroicons.json.gz` | routed to the standalone skill, not copied |
| `assets/repos/icolab/public/data/set-iconoir.json.gz` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/public/data/set-iconoir.json.gz` | routed to the standalone skill, not copied |
| `assets/repos/icolab/public/data/set-lobehub.json.gz` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/public/data/set-lobehub.json.gz` | routed to the standalone skill, not copied |
| `assets/repos/icolab/public/data/set-lucide.json.gz` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/public/data/set-lucide.json.gz` | routed to the standalone skill, not copied |
| `assets/repos/icolab/public/data/set-mynaui.json.gz` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/public/data/set-mynaui.json.gz` | routed to the standalone skill, not copied |
| `assets/repos/icolab/public/data/set-ph.json.gz` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/public/data/set-ph.json.gz` | routed to the standalone skill, not copied |
| `assets/repos/icolab/public/data/set-ri.json.gz` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/public/data/set-ri.json.gz` | routed to the standalone skill, not copied |
| `assets/repos/icolab/public/data/set-solar.json.gz` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/public/data/set-solar.json.gz` | routed to the standalone skill, not copied |
| `assets/repos/icolab/public/data/set-tabler.json.gz` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/public/data/set-tabler.json.gz` | routed to the standalone skill, not copied |
| `assets/repos/icolab/src/engine/events.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/src/engine/events.ts` | routed to the standalone skill, not copied |
| `assets/repos/icolab/src/engine/index.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/src/engine/index.ts` | routed to the standalone skill, not copied |
| `assets/repos/icolab/src/engine/storage.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/src/engine/storage.ts` | routed to the standalone skill, not copied |
| `assets/repos/icolab/src/engine/types.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/src/engine/types.ts` | routed to the standalone skill, not copied |
| `assets/repos/icolab/src/extensions/registry.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/src/extensions/registry.ts` | routed to the standalone skill, not copied |
| `assets/repos/icolab/src/extensions/starter-groups.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/src/extensions/starter-groups.ts` | routed to the standalone skill, not copied |
| `assets/repos/icolab/src/lib/dom.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/src/lib/dom.ts` | routed to the standalone skill, not copied |
| `assets/repos/icolab/src/lib/render.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/src/lib/render.ts` | routed to the standalone skill, not copied |
| `assets/repos/icolab/src/main.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/src/main.ts` | routed to the standalone skill, not copied |
| `assets/repos/icolab/src/styles/main.css` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/src/styles/main.css` | routed to the standalone skill, not copied |
| `assets/repos/icolab/src/ui/app.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/src/ui/app.ts` | routed to the standalone skill, not copied |
| `assets/repos/icolab/src/ui/components/drawer.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/src/ui/components/drawer.ts` | routed to the standalone skill, not copied |
| `assets/repos/icolab/src/ui/components/grid.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/src/ui/components/grid.ts` | routed to the standalone skill, not copied |
| `assets/repos/icolab/src/ui/components/header.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/src/ui/components/header.ts` | routed to the standalone skill, not copied |
| `assets/repos/icolab/src/ui/components/modal.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/src/ui/components/modal.ts` | routed to the standalone skill, not copied |
| `assets/repos/icolab/src/ui/components/search.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/src/ui/components/search.ts` | routed to the standalone skill, not copied |
| `assets/repos/icolab/src/ui/components/selection-bar.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/src/ui/components/selection-bar.ts` | routed to the standalone skill, not copied |
| `assets/repos/icolab/src/ui/components/sidebar.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/src/ui/components/sidebar.ts` | routed to the standalone skill, not copied |
| `assets/repos/icolab/src/ui/components/toast.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/src/ui/components/toast.ts` | routed to the standalone skill, not copied |
| `assets/repos/icolab/src/ui/icons/index.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/src/ui/icons/index.ts` | routed to the standalone skill, not copied |
| `assets/repos/icolab/src/ui/theme/tokens.css` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/src/ui/theme/tokens.css` | routed to the standalone skill, not copied |
| `assets/repos/icolab/tools/README.md` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/tools/README.md` | routed to the standalone skill, not copied |
| `assets/repos/icolab/tools/build-data.mjs` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/tools/build-data.mjs` | routed to the standalone skill, not copied |
| `assets/repos/icolab/tools/classify.mjs` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/tools/classify.mjs` | routed to the standalone skill, not copied |
| `assets/repos/icolab/tools/custom-categories.json` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/tools/custom-categories.json` | routed to the standalone skill, not copied |
| `assets/repos/icolab/tsconfig.json` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/tsconfig.json` | routed to the standalone skill, not copied |
| `assets/repos/icolab/vite.config.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/icolab/vite.config.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/BUILD_NOTES.md` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/BUILD_NOTES.md` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/HANDOFF_CONTEXT.md` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/HANDOFF_CONTEXT.md` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/README.md` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/README.md` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/boot_frontend` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/boot_frontend` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/boot_frontend.bat` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/boot_frontend.bat` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/index.html` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/index.html` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/oc_install` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/oc_install` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/oc_install.bat` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/oc_install.bat` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/package-lock.json` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/package-lock.json` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/package.json` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/package.json` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/public/icons/DATA_RESTORE.md` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/public/icons/DATA_RESTORE.md` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/public/icons/manifest.json` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/public/icons/manifest.json` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/engine/events.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/engine/events.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/engine/export/backgroundjs.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/engine/export/backgroundjs.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/engine/export/demohtml.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/engine/export/demohtml.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/engine/export/glasscss.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/engine/export/glasscss.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/engine/export/iconsjs.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/engine/export/iconsjs.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/engine/export/index.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/engine/export/index.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/engine/export/readme.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/engine/export/readme.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/engine/export/tokens.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/engine/export/tokens.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/engine/export/zip.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/engine/export/zip.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/engine/history.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/engine/history.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/engine/index.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/engine/index.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/engine/spec.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/engine/spec.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/extensions/background/index.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/extensions/background/index.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/extensions/colors/index.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/extensions/colors/index.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/extensions/export-panel/index.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/extensions/export-panel/index.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/extensions/glass/index.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/extensions/glass/index.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/extensions/icon-library/index.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/extensions/icon-library/index.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/extensions/icons-panel/index.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/extensions/icons-panel/index.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/extensions/kit-library/index.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/extensions/kit-library/index.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/extensions/panel-anatomy/index.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/extensions/panel-anatomy/index.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/extensions/registry.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/extensions/registry.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/extensions/stage-elements/index.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/extensions/stage-elements/index.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/extensions/typography/index.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/extensions/typography/index.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/lib/glyphs.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/lib/glyphs.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/lib/iconlib.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/lib/iconlib.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/lib/media.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/lib/media.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/lib/presets.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/lib/presets.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/lib/store.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/lib/store.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/lib/wavepeaks.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/lib/wavepeaks.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/main.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/main.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/styles/main.css` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/styles/main.css` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/ui/app.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/ui/app.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/ui/components/background.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/ui/components/background.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/ui/components/canvasbar.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/ui/components/canvasbar.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/ui/components/controls.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/ui/components/controls.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/ui/components/header.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/ui/components/header.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/ui/components/inspector.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/ui/components/inspector.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/ui/components/navigator.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/ui/components/navigator.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/ui/components/presetbar.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/ui/components/presetbar.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/ui/components/stage.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/ui/components/stage.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/ui/components/waveform.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/ui/components/waveform.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/ui/icons/index.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/ui/icons/index.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/ui/theme/apply.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/ui/theme/apply.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/src/ui/theme/tokens.css` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/src/ui/theme/tokens.css` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/tsconfig.json` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/tsconfig.json` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/frontend/vite.config.ts` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/frontend/vite.config.ts` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/kits/README.md` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/kits/README.md` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/mcp/README.md` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/mcp/README.md` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/mcp/package-lock.json` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/mcp/package-lock.json` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/mcp/package.json` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/mcp/package.json` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/mcp/server.mjs` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/mcp/server.mjs` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/themeanizor` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/themeanizor` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/themeanizor.bat` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/themeanizor.bat` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/themeanizor_oc_install` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/themeanizor_oc_install` | routed to the standalone skill, not copied |
| `assets/repos/themeanizor/themeanizor_oc_install.bat` | `.claude/skills/ui-ux-icons-skills/assets/repos/themeanizor/themeanizor_oc_install.bat` | routed to the standalone skill, not copied |
| `sub-skills/uiux-app-runner-mcp/SUB-SKILL.md` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-app-runner-mcp/SUB-SKILL.md` | routed to the standalone skill, not copied |
| `sub-skills/uiux-app-runner-mcp/references/mcp-tools.md` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-app-runner-mcp/references/mcp-tools.md` | routed to the standalone skill, not copied |
| `sub-skills/uiux-app-runner-mcp/references/sandbox-testing.md` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-app-runner-mcp/references/sandbox-testing.md` | routed to the standalone skill, not copied |
| `sub-skills/uiux-app-runner-mcp/scripts/restore_icon_data.py` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-app-runner-mcp/scripts/restore_icon_data.py` | routed to the standalone skill, not copied |
| `sub-skills/uiux-director/SUB-SKILL.md` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-director/SUB-SKILL.md` | routed to the standalone skill, not copied |
| `sub-skills/uiux-director/references/phase-os.md` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-director/references/phase-os.md` | routed to the standalone skill, not copied |
| `sub-skills/uiux-icon-librarian/SUB-SKILL.md` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-icon-librarian/SUB-SKILL.md` | routed to the standalone skill, not copied |
| `sub-skills/uiux-icon-librarian/references/custom-glyphs.md` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-icon-librarian/references/custom-glyphs.md` | routed to the standalone skill, not copied |
| `sub-skills/uiux-icon-librarian/references/icon-sets-licenses.md` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-icon-librarian/references/icon-sets-licenses.md` | routed to the standalone skill, not copied |
| `sub-skills/uiux-icon-librarian/scripts/icon_search.py` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-icon-librarian/scripts/icon_search.py` | routed to the standalone skill, not copied |
| `sub-skills/uiux-interactive-background/SUB-SKILL.md` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-interactive-background/SUB-SKILL.md` | routed to the standalone skill, not copied |
| `sub-skills/uiux-interactive-background/references/background-config.md` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-interactive-background/references/background-config.md` | routed to the standalone skill, not copied |
| `sub-skills/uiux-theme-kit-authoring/SUB-SKILL.md` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-theme-kit-authoring/SUB-SKILL.md` | routed to the standalone skill, not copied |
| `sub-skills/uiux-theme-kit-authoring/references/glass-recipe.md` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-theme-kit-authoring/references/glass-recipe.md` | routed to the standalone skill, not copied |
| `sub-skills/uiux-theme-kit-authoring/references/theme-spec.md` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-theme-kit-authoring/references/theme-spec.md` | routed to the standalone skill, not copied |
| `sub-skills/uiux-theme-kit-authoring/scripts/build_kit.mjs` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-theme-kit-authoring/scripts/build_kit.mjs` | routed to the standalone skill, not copied |
| `sub-skills/uiux-theme-kit-authoring/scripts/kitgen.mjs` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-theme-kit-authoring/scripts/kitgen.mjs` | routed to the standalone skill, not copied |
| `sub-skills/uiux-theme-kit-consumer/SUB-SKILL.md` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-theme-kit-consumer/SUB-SKILL.md` | routed to the standalone skill, not copied |
| `sub-skills/uiux-theme-kit-consumer/assets/orange-hollow-interactive-theme-theme-kit/AGENT_README.md` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-theme-kit-consumer/assets/orange-hollow-interactive-theme-theme-kit/AGENT_README.md` | routed to the standalone skill, not copied |
| `sub-skills/uiux-theme-kit-consumer/assets/orange-hollow-interactive-theme-theme-kit/background.js` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-theme-kit-consumer/assets/orange-hollow-interactive-theme-theme-kit/background.js` | routed to the standalone skill, not copied |
| `sub-skills/uiux-theme-kit-consumer/assets/orange-hollow-interactive-theme-theme-kit/demo.html` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-theme-kit-consumer/assets/orange-hollow-interactive-theme-theme-kit/demo.html` | routed to the standalone skill, not copied |
| `sub-skills/uiux-theme-kit-consumer/assets/orange-hollow-interactive-theme-theme-kit/glass.css` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-theme-kit-consumer/assets/orange-hollow-interactive-theme-theme-kit/glass.css` | routed to the standalone skill, not copied |
| `sub-skills/uiux-theme-kit-consumer/assets/orange-hollow-interactive-theme-theme-kit/icons.js` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-theme-kit-consumer/assets/orange-hollow-interactive-theme-theme-kit/icons.js` | routed to the standalone skill, not copied |
| `sub-skills/uiux-theme-kit-consumer/assets/orange-hollow-interactive-theme-theme-kit/theme.json` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-theme-kit-consumer/assets/orange-hollow-interactive-theme-theme-kit/theme.json` | routed to the standalone skill, not copied |
| `sub-skills/uiux-theme-kit-consumer/assets/orange-hollow-interactive-theme-theme-kit/tokens.css` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-theme-kit-consumer/assets/orange-hollow-interactive-theme-theme-kit/tokens.css` | routed to the standalone skill, not copied |
| `sub-skills/uiux-theme-kit-consumer/references/integration-recipes.md` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-theme-kit-consumer/references/integration-recipes.md` | routed to the standalone skill, not copied |
| `sub-skills/uiux-theme-kit-consumer/references/kit-contract.md` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-theme-kit-consumer/references/kit-contract.md` | routed to the standalone skill, not copied |
| `sub-skills/uiux-verification/SUB-SKILL.md` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-verification/SUB-SKILL.md` | routed to the standalone skill, not copied |
| `sub-skills/uiux-verification/references/checklists/kit-integration.md` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-verification/references/checklists/kit-integration.md` | routed to the standalone skill, not copied |
| `sub-skills/uiux-verification/references/checklists/licensing.md` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-verification/references/checklists/licensing.md` | routed to the standalone skill, not copied |
| `sub-skills/uiux-verification/scripts/audit_tokens.py` | `.claude/skills/ui-ux-icons-skills/sub-skills/uiux-verification/scripts/audit_tokens.py` | routed to the standalone skill, not copied |

## lottiefiles motion-design-skill

| Upstream | Pack | Treatment |
| --- | --- | --- |
| `.gitignore` | this file, Upstream dotfiles | recorded |
| `LICENSE` | `sub-skills/lottie-motion-design/LICENSE` | as is |
| `README.md` | `sub-skills/lottie-motion-design/references/upstream-readme.md` | text-cleaned |
| `skills/motion-design/SKILL.md` | `sub-skills/lottie-motion-design/SUB-SKILL.md` | renamed, links re-pointed at the merged references, text-cleaned; tailored for FormPromo (an In FormPromo section at the top) |
| `skills/motion-design/director/choreography.md` | `sub-skills/lottie-motion-design/references/lottie-director.md` | merged |
| `skills/motion-design/director/context-adaptation.md` | `sub-skills/lottie-motion-design/references/lottie-director.md` | merged |
| `skills/motion-design/director/core-philosophy.md` | `sub-skills/lottie-motion-design/references/lottie-director.md` | merged |
| `skills/motion-design/director/decision-framework.md` | `sub-skills/lottie-motion-design/references/lottie-director.md` | merged |
| `skills/motion-design/director/disney-principles.md` | `sub-skills/lottie-motion-design/references/lottie-director.md` | merged |
| `skills/motion-design/director/emotion-mapping.md` | `sub-skills/lottie-motion-design/references/lottie-director.md` | merged |
| `skills/motion-design/director/motion-personality.md` | `sub-skills/lottie-motion-design/references/lottie-director.md` | merged |
| `skills/motion-design/director/narrative-structure.md` | `sub-skills/lottie-motion-design/references/lottie-director.md` | merged |
| `skills/motion-design/patterns/ambient-continuous.md` | `sub-skills/lottie-motion-design/references/lottie-patterns.md` | merged |
| `skills/motion-design/patterns/entrance-exit.md` | `sub-skills/lottie-motion-design/references/lottie-patterns.md` | merged |
| `skills/motion-design/patterns/multi-element.md` | `sub-skills/lottie-motion-design/references/lottie-patterns.md` | merged |
| `skills/motion-design/patterns/state-feedback.md` | `sub-skills/lottie-motion-design/references/lottie-patterns.md` | merged |
| `skills/motion-design/reference/property-selection.md` | `sub-skills/lottie-motion-design/references/lottie-reference.md` | merged |
| `skills/motion-design/reference/quality-checklist.md` | `sub-skills/lottie-motion-design/references/lottie-reference.md` | merged |
| `skills/motion-design/reference/timing-easing-tables.md` | `sub-skills/lottie-motion-design/references/lottie-reference.md` | merged |
| `skills/motion-design/reference/troubleshooting.md` | `sub-skills/lottie-motion-design/references/lottie-reference.md` | merged |

## howseen-ai claude-motion-design

| Upstream | Pack | Treatment |
| --- | --- | --- |
| `.gitignore` | this file, Upstream dotfiles | recorded |
| `LICENSE` | `sub-skills/howseen-motion-design/LICENSE` | as is |
| `README.md` | `sub-skills/howseen-motion-design/references/upstream-readme.md` | text-cleaned, links re-pointed |
| `examples/howseen-launch/assets/logo-mark.png` | `sub-skills/howseen-motion-design/examples/howseen-launch/assets/logo-mark.webp` | re-encoded; kept as royalty-free media (owner's allowance, see Media kept) |
| `examples/howseen-launch/audio.py` | `sub-skills/howseen-motion-design/examples/howseen-launch.bundle.txt` | bundled |
| `examples/howseen-launch/fetch_assets.py` | `sub-skills/howseen-motion-design/examples/howseen-launch.bundle.txt` | bundled |
| `examples/howseen-launch/film.html` | `sub-skills/howseen-motion-design/examples/howseen-launch.bundle.txt` | bundled (two emoji in JS strings written as escapes) |
| `examples/howseen-launch/preview.gif` | `sub-skills/howseen-motion-design/examples/howseen-launch/preview.mp4` | re-encoded; kept as royalty-free media (owner's allowance, see Media kept) |
| `examples/howseen-launch/render.py` | `sub-skills/howseen-motion-design/examples/howseen-launch.bundle.txt` | bundled |
| `skill/motion-design/SKILL.md` | `sub-skills/howseen-motion-design/SUB-SKILL.md` | renamed, frontmatter quoted, remake and file notes added, text-cleaned; tailored for FormPromo (an In FormPromo section at the top) |
| `skill/motion-design/scripts/analyze_song.py` | `sub-skills/howseen-motion-design/scripts/analyze_song.py` | as is |
| `skill/motion-design/scripts/audio_template.py` | `sub-skills/howseen-motion-design/scripts/audio_template.py` | as is |
| `skill/motion-design/scripts/mcp21_client.py` | `sub-skills/howseen-motion-design/scripts/mcp21_client.py` | as is |
| `skill/motion-design/scripts/mixkit_sfx_search.py` | `sub-skills/howseen-motion-design/scripts/mixkit_sfx_search.py` | as is |
| `skill/motion-design/scripts/remake/BRIEF_TEMPLATE.md` | `sub-skills/howseen-motion-design/scripts/remake.bundle.txt` | bundled |
| `skill/motion-design/scripts/remake/core.js` | `sub-skills/howseen-motion-design/scripts/remake.bundle.txt` | bundled |
| `skill/motion-design/scripts/remake/index.html` | `sub-skills/howseen-motion-design/scripts/remake.bundle.txt` | bundled |
| `skill/motion-design/scripts/remake/remake_analyze.py` | `sub-skills/howseen-motion-design/scripts/remake.bundle.txt` | bundled |
| `skill/motion-design/scripts/remake/remake_qa.py` | `sub-skills/howseen-motion-design/scripts/remake.bundle.txt` | bundled |
| `skill/motion-design/scripts/remake/remake_render.py` | `sub-skills/howseen-motion-design/scripts/remake.bundle.txt` | bundled |
| `skill/motion-design/scripts/remake/remake_stub.py` | `sub-skills/howseen-motion-design/scripts/remake.bundle.txt` | bundled |
| `skill/motion-design/scripts/remake/remake_sync.py` | `sub-skills/howseen-motion-design/scripts/remake.bundle.txt` | bundled |
| `skill/motion-design/scripts/render_template.py` | `sub-skills/howseen-motion-design/scripts/render_template.py` | as is |
| `skill/motion-design/scripts/svgl_logos.py` | `sub-skills/howseen-motion-design/scripts/svgl_logos.py` | as is |

## Barty-Bart motion-graphics

| Upstream | Pack | Treatment |
| --- | --- | --- |
| `.gitignore` | this file, Upstream dotfiles | recorded |
| `LICENSE` | `sub-skills/barty-motion-graphics/LICENSE` | as is |
| `README.md` | `sub-skills/barty-motion-graphics/references/upstream-readme.md` | merged, text-cleaned |
| `docs/demo-cutaway.gif` | `sub-skills/barty-motion-graphics/assets/demos/demo-cutaway.mp4` | re-encoded; kept as royalty-free media (owner's allowance, see Media kept) |
| `docs/demo-panel.gif` | `sub-skills/barty-motion-graphics/assets/demos/demo-panel.mp4` | re-encoded; kept as royalty-free media (owner's allowance, see Media kept) |
| `docs/explainer-default.gif` | `sub-skills/barty-motion-graphics/assets/demos/explainer-default.mp4` | re-encoded; kept as royalty-free media (owner's allowance, see Media kept) |
| `docs/explainer-engaging.gif` | `sub-skills/barty-motion-graphics/assets/demos/explainer-engaging.mp4` | re-encoded; kept as royalty-free media (owner's allowance, see Media kept) |
| `docs/explainer-high-energy.gif` | `sub-skills/barty-motion-graphics/assets/demos/explainer-high-energy.mp4` | re-encoded; kept as royalty-free media (owner's allowance, see Media kept) |
| `docs/object-separation.gif` | `sub-skills/barty-motion-graphics/assets/demos/object-separation.mp4` | re-encoded; kept as royalty-free media (owner's allowance, see Media kept) |
| `docs/sound-effects.gif` | `sub-skills/barty-motion-graphics/assets/demos/sound-effects.mp4` | re-encoded; kept as royalty-free media (owner's allowance, see Media kept) |
| `skills/explainer-default/README.md` | `sub-skills/barty-motion-graphics/references/upstream-readme.md` | merged, text-cleaned |
| `skills/explainer-default/SKILL.md` | `sub-skills/explainer-default/SUB-SKILL.md` | renamed, text-cleaned; tailored for FormPromo (an In FormPromo section at the top) |
| `skills/explainer-engaging/README.md` | `sub-skills/barty-motion-graphics/references/upstream-readme.md` | merged, text-cleaned |
| `skills/explainer-engaging/SKILL.md` | `sub-skills/explainer-engaging/SUB-SKILL.md` | renamed, text-cleaned; tailored for FormPromo (an In FormPromo section at the top) |
| `skills/explainer-high-energy/README.md` | `sub-skills/barty-motion-graphics/references/upstream-readme.md` | merged, text-cleaned |
| `skills/explainer-high-energy/SKILL.md` | `sub-skills/explainer-high-energy/SUB-SKILL.md` | renamed, text-cleaned; tailored for FormPromo (an In FormPromo section at the top) |
| `skills/motion-broll/README.md` | `sub-skills/barty-motion-graphics/references/upstream-readme.md` | merged, text-cleaned |
| `skills/motion-broll/SKILL.md` | `sub-skills/motion-broll/SUB-SKILL.md` | renamed, text-cleaned; tailored for FormPromo (an In FormPromo section at the top) |
| `skills/motion-broll/engine/base.css` | `sub-skills/motion-broll/engine/base.css` | as is |
| `skills/motion-broll/engine/beats.js` | `sub-skills/motion-broll/engine/beats.js` | as is |
| `skills/motion-broll/engine/build.py` | `sub-skills/motion-broll/engine/build.py` | as is |
| `skills/motion-broll/engine/fonts/Geist-Variable.woff2` | `sub-skills/motion-broll/engine/fonts/Geist-Variable.woff2` | as is; kept as royalty-free media (owner's allowance, see Media kept) |
| `skills/motion-broll/engine/fonts/GeistMono-Medium.woff2` | `sub-skills/motion-broll/engine/fonts/GeistMono-Medium.woff2` | as is; kept as royalty-free media (owner's allowance, see Media kept) |
| `skills/motion-broll/engine/fonts/OFL-Geist.txt` | `sub-skills/motion-broll/engine/fonts/OFL-Geist.txt` | as is |
| `skills/motion-broll/engine/motion.js` | `sub-skills/motion-broll/engine/motion.js` | as is |
| `skills/motion-broll/engine/render.js` | `sub-skills/motion-broll/engine/render.js` | as is |
| `skills/motion-broll/examples/opus-aoe2/01-opus-drop.html` | `sub-skills/motion-broll/examples/opus-aoe2.bundle.txt` | bundled |
| `skills/motion-broll/examples/opus-aoe2/02-pip-builds.html` | `sub-skills/motion-broll/examples/opus-aoe2.bundle.txt` | bundled (emoji written as HTML entities or JS escapes) |
| `skills/motion-broll/examples/opus-aoe2/03-effort-slider.html` | `sub-skills/motion-broll/examples/opus-aoe2.bundle.txt` | bundled |
| `skills/motion-broll/examples/opus-aoe2/04-master-prompt.html` | `sub-skills/motion-broll/examples/opus-aoe2.bundle.txt` | bundled |
| `skills/motion-broll/examples/opus-aoe2/05-low-vs-max.html` | `sub-skills/motion-broll/examples/opus-aoe2.bundle.txt` | bundled |
| `skills/motion-broll/examples/opus-aoe2/06-chapter.html` | `sub-skills/motion-broll/examples/opus-aoe2.bundle.txt` | bundled |
| `skills/motion-broll/examples/opus-aoe2/plan.json` | `sub-skills/motion-broll/examples/opus-aoe2.bundle.txt` | bundled |
| `skills/motion-broll/reference/engine-api.md` | `sub-skills/motion-broll/reference/engine-api.md` | text-cleaned |
| `skills/motion-broll/scripts/composite.py` | `sub-skills/motion-broll/scripts/composite.py` | as is |
| `skills/motion-broll/scripts/inspect_video.py` | `sub-skills/motion-broll/scripts/inspect_video.py` | as is |
| `skills/motion-broll/scripts/make_pages.py` | `sub-skills/motion-broll/scripts/make_pages.py` | as is |
| `skills/motion-broll/scripts/setup.sh` | `sub-skills/motion-broll/scripts/setup.sh` | as is |
| `skills/motion-broll/scripts/words.py` | `sub-skills/motion-broll/scripts/words.py` | as is |
| `skills/motion-broll/templates/compare.html` | `sub-skills/motion-broll/templates/compare.html` | as is |
| `skills/motion-broll/templates/viewer.html` | `sub-skills/motion-broll/templates/viewer.html` | as is |
| `skills/object-separation/README.md` | `sub-skills/barty-motion-graphics/references/upstream-readme.md` | merged, text-cleaned |
| `skills/object-separation/SKILL.md` | `sub-skills/object-separation/SUB-SKILL.md` | renamed, text-cleaned; tailored for FormPromo (an In FormPromo section at the top) |
| `skills/sound-effects/LICENSES.md` | `sub-skills/sound-effects/references/sfx-library.md` | merged, text-cleaned |
| `skills/sound-effects/MUSIC.md` | `sub-skills/sound-effects/references/sfx-library.md` | merged, text-cleaned |
| `skills/sound-effects/README.md` | `sub-skills/barty-motion-graphics/references/upstream-readme.md` | merged, text-cleaned |
| `skills/sound-effects/SKILL.md` | `sub-skills/sound-effects/SUB-SKILL.md` | renamed, text-cleaned; tailored for FormPromo (an In FormPromo section at the top) |
| `skills/sound-effects/TOP-PICKS.md` | `sub-skills/sound-effects/references/sfx-library.md` | merged, text-cleaned |
| `skills/sound-effects/scripts/report.py` | `sub-skills/sound-effects/scripts/report.py` | as is |
| `skills/sound-effects/scripts/sound_pass.py` | `sub-skills/sound-effects/scripts/sound_pass.py` | as is |
| `skills/sound-effects/sfx/manifest.json` | `sub-skills/sound-effects/sfx/manifest.json` | as is |
| `skills/sound-effects/sfx/[category]/*.ogg (109 files)` | `sub-skills/sound-effects/sfx/sfx-bank.ogg` | banked; byte ranges and sha256 in `sub-skills/sound-effects/sfx/sfx-bank.index.json`; categories: ambience 3, click 8, ding 9, glitch 7, impact 11, kit 6, pop 15, riser 12, tick 3, transition 12, typing 5, ui-blip 11, whoosh 7; kept as royalty-free media (owner's allowance, see Media kept) |
| `(new)` | `sub-skills/sound-effects/scripts/restore_sfx.py` | added: restores the bank to files |
| `(new)` | `sub-skills/barty-motion-graphics/SUB-SKILL.md` | added: family hub; tailored for FormPromo (an In FormPromo section at the top) |

## charlie947 motion-graphics-skills

| Upstream | Pack | Treatment |
| --- | --- | --- |
| `.gitignore` | this file, Upstream dotfiles | recorded verbatim |
| `.polish-metadata.json` | this file, Upstream dotfiles | recorded verbatim |
| `LICENSE` | `sub-skills/charlie-motion-graphics/LICENSE` | as is |
| `README.md` | `sub-skills/charlie-motion-graphics/references/upstream-readme.md` | HTML converted to markdown, links re-pointed, contents added, text-cleaned |
| `assets/readme/charlie.png` | `sub-skills/charlie-motion-graphics/assets/readme/charlie.webp` | re-encoded; kept as royalty-free media (owner's allowance, see Media kept) |
| `assets/readme/demo-launch.gif` | `sub-skills/charlie-motion-graphics/assets/readme/demo-launch.mp4` | re-encoded; kept as royalty-free media (owner's allowance, see Media kept) |
| `assets/readme/demo-milestone.gif` | `sub-skills/charlie-motion-graphics/assets/readme/demo-milestone.mp4` | re-encoded; kept as royalty-free media (owner's allowance, see Media kept) |
| `assets/readme/hero-dark.png` | `sub-skills/charlie-motion-graphics/assets/readme/hero-dark.webp` | re-encoded; kept as royalty-free media (owner's allowance, see Media kept) |
| `assets/readme/hero-light.png` | `sub-skills/charlie-motion-graphics/assets/readme/hero-light.webp` | re-encoded; kept as royalty-free media (owner's allowance, see Media kept) |
| `assets/readme/social-preview.png` | `sub-skills/charlie-motion-graphics/assets/readme/social-preview.webp` | re-encoded; kept as royalty-free media (owner's allowance, see Media kept) |
| `downloads/motion-prompt-writer.zip` | not shipped | byte-identical archive of a skill folder that ships as a sub-skill (see Archives) |
| `downloads/reference-to-motion.zip` | not shipped | byte-identical archive of a skill folder that ships as a sub-skill (see Archives) |
| `prompts/brand-design-system.md` | `sub-skills/charlie-motion-graphics/references/prompts.md` | merged |
| `prompts/briefs.md` | `sub-skills/charlie-motion-graphics/references/prompts.md` | merged |
| `prompts/effects.md` | `sub-skills/charlie-motion-graphics/references/prompts.md` | merged |
| `prompts/polish.md` | `sub-skills/charlie-motion-graphics/references/prompts.md` | merged |
| `prompts/start-here.md` | `sub-skills/charlie-motion-graphics/references/prompts.md` | merged |
| `skills/animated-chart/SKILL.md` | `sub-skills/animated-chart/SUB-SKILL.md` | renamed, text-cleaned; tailored for FormPromo (an In FormPromo section at the top) |
| `skills/apple-launch-film/SKILL.md` | `sub-skills/apple-launch-film/SUB-SKILL.md` | renamed, text-cleaned; tailored for FormPromo (an In FormPromo section at the top) |
| `skills/brand-intake/SKILL.md` | `sub-skills/brand-intake/SUB-SKILL.md` | renamed, text-cleaned; tailored for FormPromo (an In FormPromo section at the top) |
| `skills/launch-video/SKILL.md` | `sub-skills/launch-video/SUB-SKILL.md` | renamed, text-cleaned; tailored for FormPromo (an In FormPromo section at the top) |
| `skills/loop-cover/SKILL.md` | `sub-skills/loop-cover/SUB-SKILL.md` | renamed, text-cleaned; tailored for FormPromo (an In FormPromo section at the top) |
| `skills/milestone-reveal/SKILL.md` | `sub-skills/milestone-reveal/SUB-SKILL.md` | renamed, text-cleaned; tailored for FormPromo (an In FormPromo section at the top) |
| `skills/model-showdown/SKILL.md` | `sub-skills/model-showdown/SUB-SKILL.md` | renamed, text-cleaned; tailored for FormPromo (an In FormPromo section at the top) |
| `skills/motion-brief-writer/SKILL.md` | `sub-skills/motion-brief-writer/SUB-SKILL.md` | renamed, XML instruction tags turned into headings, text-cleaned; tailored for FormPromo (an In FormPromo section at the top) |
| `skills/motion-effects/SKILL.md` | `sub-skills/motion-effects/SUB-SKILL.md` | renamed, text-cleaned; tailored for FormPromo (an In FormPromo section at the top) |
| `skills/motion-effects/references/effects.md` | `sub-skills/motion-effects/references/effects-catalog.md` | renamed to avoid a basename clash, contents added |
| `skills/motion-prompt-writer/CANON-FACTS.txt` | `sub-skills/motion-prompt-writer/SUB-SKILL.md` | inlined verbatim as the Canon facts section; tailored for FormPromo (an In FormPromo section at the top) |
| `skills/motion-prompt-writer/SKILL.md` | `sub-skills/motion-prompt-writer/SUB-SKILL.md` | renamed, XML instruction tags turned into headings, text-cleaned; tailored for FormPromo (an In FormPromo section at the top) |
| `skills/newsletter-promo/SKILL.md` | `sub-skills/newsletter-promo/SUB-SKILL.md` | renamed, text-cleaned; tailored for FormPromo (an In FormPromo section at the top) |
| `skills/reel-export/SKILL.md` | `sub-skills/reel-export/SUB-SKILL.md` | renamed, text-cleaned; tailored for FormPromo (an In FormPromo section at the top) |
| `skills/reference-to-motion/SKILL.md` | `sub-skills/reference-to-motion/SUB-SKILL.md` | renamed, XML instruction tags turned into headings, text-cleaned; tailored for FormPromo (an In FormPromo section at the top) |
| `skills/title-sequence-3d/SKILL.md` | `sub-skills/title-sequence-3d/SUB-SKILL.md` | renamed, text-cleaned; tailored for FormPromo (an In FormPromo section at the top) |
| `skills/vox-explainer/SKILL.md` | `sub-skills/vox-explainer/SUB-SKILL.md` | renamed, text-cleaned; tailored for FormPromo (an In FormPromo section at the top) |
| `validate-skills.sh` | `sub-skills/charlie-motion-graphics/scripts/validate-skills.sh` | as is |
| `(new)` | `sub-skills/charlie-motion-graphics/SUB-SKILL.md` | added: family hub; tailored for FormPromo (an In FormPromo section at the top) |

## haidrrrry claude-remotion-skill

| Upstream | Pack | Treatment |
| --- | --- | --- |
| `.gitignore` | this file, Upstream dotfiles | recorded |
| `CONTRIBUTING.md` | `sub-skills/remotion-motion-graphics/references/upstream-readme.md` | merged, text-cleaned |
| `LICENSE` | `sub-skills/remotion-motion-graphics/LICENSE` | as is |
| `README.md` | `sub-skills/remotion-motion-graphics/references/upstream-readme.md` | merged, text-cleaned |
| `demo.gif` | `sub-skills/remotion-motion-graphics/assets/demos/demo-gif.mp4` | re-encoded; kept as royalty-free media (owner's allowance, see Media kept) |
| `demo.mp4` | `sub-skills/remotion-motion-graphics/assets/demos/demo.mp4` | as is; kept as royalty-free media (owner's allowance, see Media kept) |
| `examples/README.md` | `sub-skills/remotion-motion-graphics/references/upstream-readme.md` | merged, text-cleaned |
| `examples/package.json` | `sub-skills/remotion-motion-graphics/examples/remotion-examples.bundle.txt` | bundled |
| `examples/scripts/gen-sfx.mjs` | `sub-skills/remotion-motion-graphics/examples/remotion-examples.bundle.txt` | bundled |
| `examples/scripts/gen-track.mjs` | `sub-skills/remotion-motion-graphics/examples/remotion-examples.bundle.txt` | bundled |
| `examples/src/Root.tsx` | `sub-skills/remotion-motion-graphics/examples/remotion-examples.bundle.txt` | bundled |
| `examples/src/codeedit/CodeEdit.tsx` | `sub-skills/remotion-motion-graphics/examples/remotion-examples.bundle.txt` | bundled |
| `examples/src/components/Layers.tsx` | `sub-skills/remotion-motion-graphics/examples/remotion-examples.bundle.txt` | bundled |
| `examples/src/components/Motion.tsx` | `sub-skills/remotion-motion-graphics/examples/remotion-examples.bundle.txt` | bundled |
| `examples/src/focuscat/FocusCat.tsx` | `sub-skills/remotion-motion-graphics/examples/remotion-examples.bundle.txt` | bundled |
| `examples/src/focuscat/PixelCat.tsx` | `sub-skills/remotion-motion-graphics/examples/remotion-examples.bundle.txt` | bundled |
| `examples/src/focuscat/theme2.ts` | `sub-skills/remotion-motion-graphics/examples/remotion-examples.bundle.txt` | bundled |
| `examples/src/index.ts` | `sub-skills/remotion-motion-graphics/examples/remotion-examples.bundle.txt` | bundled |
| `examples/src/scenes/Bio.tsx` | `sub-skills/remotion-motion-graphics/examples/remotion-examples.bundle.txt` | bundled |
| `examples/src/scenes/CTA.tsx` | `sub-skills/remotion-motion-graphics/examples/remotion-examples.bundle.txt` | bundled |
| `examples/src/scenes/Hook.tsx` | `sub-skills/remotion-motion-graphics/examples/remotion-examples.bundle.txt` | bundled |
| `examples/src/scenes/Ships.tsx` | `sub-skills/remotion-motion-graphics/examples/remotion-examples.bundle.txt` | bundled (emoji written as JS escapes) |
| `examples/src/selffix/SelfFix.tsx` | `sub-skills/remotion-motion-graphics/examples/remotion-examples.bundle.txt` | bundled (emoji written as JS escapes) |
| `examples/src/skill/SkillPromo.tsx` | `sub-skills/remotion-motion-graphics/examples/remotion-examples.bundle.txt` | bundled (emoji written as JS escapes) |
| `examples/src/theme.ts` | `sub-skills/remotion-motion-graphics/examples/remotion-examples.bundle.txt` | bundled |
| `examples/videos/focus-cat-promo.mp4` | `sub-skills/remotion-motion-graphics/assets/demos/focus-cat-promo.mp4` | as is; kept as royalty-free media (owner's allowance, see Media kept) |
| `examples/videos/focus-cat.gif` | `sub-skills/remotion-motion-graphics/assets/demos/focus-cat-gif.mp4` | re-encoded; kept as royalty-free media (owner's allowance, see Media kept) |
| `remotion-motion-graphics.skill` | not shipped | byte-identical archive of the skill folder (see Archives) |
| `remotion-motion-graphics/SKILL.md` | `sub-skills/remotion-motion-graphics/SUB-SKILL.md` | renamed, files note added, text-cleaned; tailored for FormPromo (an In FormPromo section at the top) |
| `remotion-motion-graphics/assets/theme.ts` | `sub-skills/remotion-motion-graphics/assets/theme.ts` | as is |
| `remotion-motion-graphics/references/design-rules.md` | `sub-skills/remotion-motion-graphics/references/design-rules.md` | text-cleaned; tailored for FormPromo (a note on the sound design section) |
| `remotion-motion-graphics/references/motion-patterns.md` | `sub-skills/remotion-motion-graphics/references/motion-patterns.md` | JSX code blocks moved verbatim to `sub-skills/remotion-motion-graphics/assets/motion-patterns.snippets.tsx` |
| `scripts/build-skill.sh` | `sub-skills/remotion-motion-graphics/references/upstream-readme.md` | merged verbatim as a code block |

## Pack files added or rewritten for FormPromo

| Upstream | Pack | Treatment |
| --- | --- | --- |
| `(new)` | `SKILL.md` | rewritten for FormPromo: router table, Sources and attribution, layout, standing rules |
| `(new)` | `NOTICE` | added: attribution, copyright lines, changes, media licences |
| `(new)` | `sub-skills/motion-director/SUB-SKILL.md` | rewritten for FormPromo: routes to FormPromo first (kits, templates, commands, MCP tools, the Form apps as hosts), standing rules, conflicts; tailored for FormPromo |
| `(new)` | `evals/evals.json` | rewritten for FormPromo; the inherited intro evals stay in the standalone skill's `evals.json` |
| `(new)` | `assets/snippets/markup-snippets.html` | kept the motion-broll snippet; the two ui-ux snippets left with the routed sub-skills |
| `(new)` | `scripts/unbundle.py` | as is; the example bundles of the MIT sources need it |

## Left out (routed to the standalone skills)

The pack's `intro-ai-skillset` hub and its six sub-skills (`concept-lab`, `delivery-shell`, `frame-morph-engine`, `intro-director`, `motion-physics`, `render-qa`), the `ui-ux-icons-skills` hub and its seven `uiux-*` sub-skills, `assets/repos/` (the icolab and themeanizor bundles and the icolab icon data), the intro templates and shells under `assets/`, `references/`, `reference/` (the catalogs and own-work pages) and the intro scripts (`build_catalog.py`, `extract_reference.py`, `inventory_assets.py`, `qa_motion.py`, `render_frames.py`, `svg_frames.py`, `vector_morph.py`) were compared byte for byte with `.claude/skills/intro-ai-skillset` and `.claude/skills/ui-ux-icons-skills`. The intro files are identical; the ui-ux files differ only by the pack's text cleaning. They are not copied again; `motion-director` and the root `SKILL.md` route to the standalone skills.

## Bundles

Restore any of these with `python3 scripts/unbundle.py [bundle] [dest-dir]`. `--list` prints the contained files and `--check` verifies every sha256. Code, data and HTML files inside a bundle are byte-identical to upstream, except where an emoji was rewritten as an escape or HTML entity (noted per file above). Markdown files inside a bundle carry the same text cleaning as the rest of the pack: em dashes replaced and emoji removed. Every bundle was restored and compared file by file against its staged source before packaging.

| Bundle | Files | Bytes | sha256 |
| --- | --- | --- | --- |
| `sub-skills/remotion-motion-graphics/examples/remotion-examples.bundle.txt` | 18 | 93129 | `a74dc0e44c4af540` |
| `sub-skills/howseen-motion-design/scripts/remake.bundle.txt` | 8 | 24478 | `e5b12f7424296f8b` |
| `sub-skills/howseen-motion-design/examples/howseen-launch.bundle.txt` | 4 | 38941 | `f8027a8260ff22ce` |
| `sub-skills/motion-broll/examples/opus-aoe2.bundle.txt` | 7 | 28296 | `642bfb6d0c494c16` |

## Sound bank

Kept by the owner's allowance (royalty-free, CC0). 
`sub-skills/sound-effects/sfx/sfx-bank.ogg` is the byte-exact concatenation of the 109 upstream `.ogg` files, in sorted path order. Concatenated Ogg files form a valid chained Ogg stream. `sub-skills/sound-effects/sfx/sfx-bank.index.json` records each file's path, offset, length and sha256, and `sub-skills/sound-effects/scripts/restore_sfx.py` writes them back and verifies them.

## Media conversions

| Pack file | From | Bytes before | Bytes after | Notes |
| --- | --- | --- | --- | --- |
| `sub-skills/barty-motion-graphics/assets/demos/demo-cutaway.mp4` | `repos/Barty-Bart_motion-graphics/docs/demo-cutaway.gif` | 600526 | 131392 | animated GIF to H.264 MP4, CRF 23, yuv420p, every frame kept |
| `sub-skills/barty-motion-graphics/assets/demos/demo-panel.mp4` | `repos/Barty-Bart_motion-graphics/docs/demo-panel.gif` | 2989829 | 285873 | animated GIF to H.264 MP4, CRF 23, yuv420p, every frame kept |
| `sub-skills/barty-motion-graphics/assets/demos/explainer-default.mp4` | `repos/Barty-Bart_motion-graphics/docs/explainer-default.gif` | 3609288 | 374021 | animated GIF to H.264 MP4, CRF 23, yuv420p, every frame kept |
| `sub-skills/barty-motion-graphics/assets/demos/explainer-engaging.mp4` | `repos/Barty-Bart_motion-graphics/docs/explainer-engaging.gif` | 4683486 | 272076 | animated GIF to H.264 MP4, CRF 23, yuv420p, every frame kept |
| `sub-skills/barty-motion-graphics/assets/demos/explainer-high-energy.mp4` | `repos/Barty-Bart_motion-graphics/docs/explainer-high-energy.gif` | 3925103 | 333598 | animated GIF to H.264 MP4, CRF 23, yuv420p, every frame kept |
| `sub-skills/barty-motion-graphics/assets/demos/object-separation.mp4` | `repos/Barty-Bart_motion-graphics/docs/object-separation.gif` | 4915156 | 350426 | animated GIF to H.264 MP4, CRF 23, yuv420p, every frame kept |
| `sub-skills/barty-motion-graphics/assets/demos/sound-effects.mp4` | `repos/Barty-Bart_motion-graphics/docs/sound-effects.gif` | 4880030 | 309352 | animated GIF to H.264 MP4, CRF 23, yuv420p, every frame kept |
| `sub-skills/charlie-motion-graphics/assets/readme/demo-launch.mp4` | `repos/charlie947_motion-graphics-skills/assets/readme/demo-launch.gif` | 4962226 | 577938 | animated GIF to H.264 MP4, CRF 23, yuv420p, every frame kept |
| `sub-skills/charlie-motion-graphics/assets/readme/demo-milestone.mp4` | `repos/charlie947_motion-graphics-skills/assets/readme/demo-milestone.gif` | 7161853 | 1480820 | animated GIF to H.264 MP4, CRF 23, yuv420p, every frame kept |
| `sub-skills/howseen-motion-design/examples/howseen-launch/preview.mp4` | `repos/howseen-ai_claude-motion-design/examples/howseen-launch/preview.gif` | 4180819 | 554508 | animated GIF to H.264 MP4, CRF 23, yuv420p, every frame kept |
| `sub-skills/remotion-motion-graphics/assets/demos/demo-gif.mp4` | `repos/haidrrrry_claude-remotion-skill/demo.gif` | 5174228 | 96959 | animated GIF to H.264 MP4, CRF 23, yuv420p, every frame kept |
| `sub-skills/remotion-motion-graphics/assets/demos/focus-cat-gif.mp4` | `repos/haidrrrry_claude-remotion-skill/examples/videos/focus-cat.gif` | 5785749 | 133448 | animated GIF to H.264 MP4, CRF 23, yuv420p, every frame kept |
| `sub-skills/charlie-motion-graphics/assets/readme/charlie.webp` | `repos/charlie947_motion-graphics-skills/assets/readme/charlie.png` | 44871 | 3856 | PNG to WebP, alpha kept where present |
| `sub-skills/charlie-motion-graphics/assets/readme/hero-dark.webp` | `repos/charlie947_motion-graphics-skills/assets/readme/hero-dark.png` | 202228 | 51564 | PNG to WebP, alpha kept where present, resized to 2048 px on the long side, aspect kept |
| `sub-skills/charlie-motion-graphics/assets/readme/hero-light.webp` | `repos/charlie947_motion-graphics-skills/assets/readme/hero-light.png` | 277961 | 51438 | PNG to WebP, alpha kept where present, resized to 2048 px on the long side, aspect kept |
| `sub-skills/charlie-motion-graphics/assets/readme/social-preview.webp` | `repos/charlie947_motion-graphics-skills/assets/readme/social-preview.png` | 90342 | 39842 | PNG to WebP, alpha kept where present |
| `sub-skills/howseen-motion-design/examples/howseen-launch/assets/logo-mark.webp` | `repos/howseen-ai_claude-motion-design/examples/howseen-launch/assets/logo-mark.png` | 6965 | 3660 | PNG to WebP, alpha kept where present |

Unchanged media: `sub-skills/remotion-motion-graphics/assets/demos/demo.mp4`, `sub-skills/remotion-motion-graphics/assets/demos/focus-cat-promo.mp4`, the sound bank, and the fonts `sub-skills/motion-broll/engine/fonts/Geist-Variable.woff2` and `sub-skills/motion-broll/engine/fonts/GeistMono-Medium.woff2` (licence `sub-skills/motion-broll/engine/fonts/OFL-Geist.txt`).

## Media kept (owner's allowance)

FormPromo's tree rule is that footage, music, stock and rendered output stay out. For this skill only, the owner allowed royalty-free media that a sub-skill reads as a working asset or an example. Nothing referenced was left out. Licence per group:

| Files | Licence |
| --- | --- |
| `sub-skills/sound-effects/sfx/sfx-bank.ogg` (109 sounds), `sfx-bank.index.json`, `manifest.json` | CC0 1.0 (Kenney, and Freesound uploaders verified CC0 per sound; authors in `sfx/manifest.json` and `references/sfx-library.md`). Mixkit alternatives named in the manifest are downloaded at runtime and never shipped |
| `sub-skills/motion-broll/engine/fonts/Geist-Variable.woff2`, `GeistMono-Medium.woff2` | SIL Open Font License 1.1, Copyright (c) 2023 Vercel, in collaboration with basement.studio; text in `OFL-Geist.txt` |
| `sub-skills/barty-motion-graphics/assets/demos/*.mp4` (7) | MIT, Copyright (c) 2026 Bart (Barty-Bart/motion-graphics); upstream README demos, converted from GIF |
| `sub-skills/charlie-motion-graphics/assets/readme/*.mp4` (2), `*.webp` (4) | MIT, Copyright (c) 2026 Charlie Hills (charlie947/motion-graphics-skills) |
| `sub-skills/howseen-motion-design/examples/howseen-launch/preview.mp4`, `assets/logo-mark.webp` | MIT, Copyright (c) 2026 Howseen AI (Raphaël Aubry) |
| `sub-skills/remotion-motion-graphics/assets/demos/*.mp4` (4) | MIT, Copyright (c) 2025 haidrrrry |

Because `.gitignore` excludes `*.mp4`, the repository's `.gitignore` re-includes these demo clips for `.claude/skills/form-motiongraphic` and its `.agents/skills` mirror only.

## Left out (media)

No media was left out of the five MIT sources: every clip, image, font and sound is referenced by a sub-skill. The treatment is defined so that a later change that drops an unreferenced file records it here.

## Archives recorded but not shipped

Each archive was opened and every member compared with the folder that ships. All matched byte for byte.

| Upstream archive | Contents | Ships as |
| --- | --- | --- |
| charlie947 `downloads/motion-prompt-writer.zip` | `motion-prompt-writer/SKILL.md` | `sub-skills/motion-prompt-writer/SUB-SKILL.md` |
| charlie947 `downloads/reference-to-motion.zip` | `reference-to-motion/SKILL.md` | `sub-skills/reference-to-motion/SUB-SKILL.md` |
| haidrrrry `remotion-motion-graphics.skill` | `SKILL.md`, `references/design-rules.md`, `references/motion-patterns.md`, `assets/theme.ts` | `sub-skills/remotion-motion-graphics/` |


## Upstream dotfiles

**lottiefiles/motion-design-skill `.gitignore`**

```text
.DS_Store
research materials/
```

**howseen-ai/claude-motion-design `.gitignore`**

```text
examples/*/assets/audio/
examples/*/assets/sfx/
examples/*/assets/svg/
examples/*/assets/wordpress.svg
examples/*/assets/shopify.svg
examples/*/assets/ghost.svg
examples/*/fonts/
examples/*/sub*/
examples/*/probe/
examples/*/out/
__pycache__/
.DS_Store
```

**Barty-Bart/motion-graphics `.gitignore`**

```text
node_modules/
motion/
.DS_Store
*.mov
__pycache__/
*.pyc
```

**charlie947/motion-graphics-skills `.gitignore`**

```text
.DS_Store
```

**haidrrrry/claude-remotion-skill `.gitignore`**

```text
.DS_Store
node_modules/
examples/out/
examples/public/sfx/
```

**charlie947/motion-graphics-skills `.polish-metadata.json`**

```json
{
  "repo": "charlie947/motion-graphics-skills",
  "description": "13 Claude Code skills for launch-grade motion graphics. Every frame is code. No After Effects, no video generator.",
  "homepage": "https://charliehills.substack.com",
  "topics": [
    "claude-code",
    "agent-skills",
    "claude",
    "claude-skills",
    "codex",
    "motion-graphics",
    "animation",
    "video",
    "hyperframes",
    "ai-marketing"
  ],
  "socialPreview": "assets/readme/social-preview.png",
  "socialPreviewSettingsUrl": "https://github.com/charlie947/motion-graphics-skills/settings"
}
```

## Licences and credits

- The five GitHub repos are MIT. Each LICENSE ships unchanged: `sub-skills/lottie-motion-design/LICENSE`, `sub-skills/howseen-motion-design/LICENSE`, `sub-skills/barty-motion-graphics/LICENSE`, `sub-skills/charlie-motion-graphics/LICENSE`, `sub-skills/remotion-motion-graphics/LICENSE`.
- Sound effects (kept by the owner's allowance): per-file licence, source and attribution live in `sub-skills/sound-effects/sfx/manifest.json` and in the LICENSES.md section of `sub-skills/sound-effects/references/sfx-library.md`.
- Fonts: Geist and Geist Mono under the SIL Open Font License, text in `sub-skills/motion-broll/engine/fonts/OFL-Geist.txt`.
- Icon sets: not carried here. They are in the standalone `ui-ux-icons-skills` skill with their notices.
- Attribution for the five MIT repositories is in `NOTICE` and in the root `SKILL.md` section Sources and attribution.

The lines below are the upstream pack's record of the icon sets, kept for the routed skill:

  - `assets/repos/icolab/public/data/set-bi.json.gz`: Bootstrap, MIT
  - `assets/repos/icolab/public/data/set-bx.json.gz`: Boxicons, MIT
  - `assets/repos/icolab/public/data/set-customized.json.gz`: Customized, Your project
  - `assets/repos/icolab/public/data/set-heroicons.json.gz`: Heroicons, MIT
  - `assets/repos/icolab/public/data/set-iconoir.json.gz`: Iconoir, MIT
  - `assets/repos/icolab/public/data/set-lobehub.json.gz`: LobeHub AI, MIT
  - `assets/repos/icolab/public/data/set-lucide.json.gz`: Lucide, ISC
  - `assets/repos/icolab/public/data/set-mynaui.json.gz`: Myna UI, MIT
  - `assets/repos/icolab/public/data/set-ph.json.gz`: Phosphor, MIT
  - `assets/repos/icolab/public/data/set-ri.json.gz`: Remix Icon, Apache-2.0
  - `assets/repos/icolab/public/data/set-solar.json.gz`: Solar, CC-BY-4.0
  - `assets/repos/icolab/public/data/set-tabler.json.gz`: Tabler, MIT
  - `assets/repos/icolab/public/data/manifest.json`: the dataset manifest (categories and counts). The full per-set licence notes are `LICENSES.md` inside `assets/repos/icolab.bundle.txt`.


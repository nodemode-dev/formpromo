# Credits and third-party notices · ui-ux-icons-skills

The skill's own text, scripts and the two working repositories it bundles (IcoLab in `assets/repos/icolab`, themeanizor in `assets/repos/themeanizor`, and the exported kit in `sub-skills/uiux-theme-kit-consumer/assets`) are the owner's work, kept in FormPromo under GPL-3.0-only. The third-party material below keeps its own licence. The per-set ledger the pack came with is `assets/repos/icolab/LICENSES.md`; this file adds the credits and notices those licences ask for.

## What is redistributed, and how it was changed

The icon data is `assets/repos/icolab/public/data/set-[prefix].json.gz`, one gzipped JSON file per set, with `manifest.json` beside it (36,769 icons in 11 sets). `assets/repos/themeanizor/frontend/public/icons/` holds only a copy of the manifest; its data was removed. IcoLab's `tools/build-data.mjs` built the files from the Iconify JSON packages (`@iconify-json/[prefix]`) and `@lobehub/icons-static-svg`, so every set is redistributed **modified**: each icon's inner SVG markup is kept as the package publishes it (drawn in `currentColor`), the outer `svg` element is removed, a name, size, style and keyword category are added, the set is written as one JSON file and gzipped. No icon path was redrawn.

| Set (prefix, icons) | Creator and copyright | Source | Licence |
| --- | --- | --- | --- |
| Solar (`solar`, 7,410) | 480 Design | https://github.com/480-Design/Solar-Icon-Set, through `@iconify-json/solar` | CC BY 4.0, https://creativecommons.org/licenses/by/4.0/ |
| Lucide (`lucide`, 2,023; tags from `lucide-static`) | Copyright (c) 2026 Lucide Icons and Contributors; Feather portions Copyright (c) 2013-present Cole Bemis | https://github.com/lucide-icons/lucide | ISC; the Feather portions MIT |
| Tabler Icons (`tabler`, 6,378) | Copyright (c) 2020-2026 Paweł Kuna | https://github.com/tabler/tabler-icons | MIT |
| Phosphor (`ph`, 9,198) | Copyright (c) 2023 Phosphor Icons | https://github.com/phosphor-icons/core | MIT |
| Bootstrap Icons (`bi`, 2,090) | Copyright (c) 2019-2024 The Bootstrap Authors | https://github.com/twbs/icons | MIT |
| Heroicons (`heroicons`, 1,297) | Copyright (c) Tailwind Labs, Inc. | https://github.com/tailwindlabs/heroicons | MIT |
| Iconoir (`iconoir`, 2,020) | Copyright (c) 2021 Luca Burgio | https://github.com/iconoir-icons/iconoir | MIT |
| Boxicons, with the Boxicons Brands glyphs (`bx`, 2,423) | Copyright (c) 2026 Boxicons | https://github.com/box-icons/boxicons-core | MIT |
| Myna UI Icons (`mynaui`, 2,888) | Copyright (c) Praveen Juge | https://github.com/praveenjuge/mynaui-icons | MIT |
| LobeHub AI (`lobehub`, 903) | Copyright (c) 2023 LobeHub | https://github.com/lobehub/lobe-icons, through `@lobehub/icons-static-svg` | MIT for the SVG files; the marks are trademarks (below) |
| Brand marks (from LobeHub and Lucide) (`customized`, 139; formerly "Customized") | 138 icons are LobeHub drawings (Copyright (c) 2023 LobeHub) and 1 (`link`) is a Lucide drawing (Copyright (c) 2026 Lucide Icons and Contributors) | the owner's own icon file; each kept icon has the same path data as the LobeHub or Lucide icon in this pack | MIT (the 138 LobeHub icons) and ISC (`link`), with the notices below |

## Solar attribution (CC BY 4.0)

"Solar Icon Set" by 480 Design (https://github.com/480-Design/Solar-Icon-Set; Figma source https://www.figma.com/community/file/1166831539721848736), licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Redistributed here modified: converted to `currentColor` SVG bodies, repackaged into IcoLab's gzipped JSON format with names, styles and categories added (`assets/repos/icolab/public/data/set-solar.json.gz`). No endorsement by 480 Design is implied. Any product that ships Solar icons copied from this pack must carry the same credit where its credits are shown.

## Trademarks

The LobeHub AI set is 903 logos of companies and products (OpenAI, Anthropic, Google, Microsoft, Meta, Apple, Adobe, NVIDIA and others). The brand logos inside the other sets (for example Tabler's `brand-*`, Phosphor's `*-logo`, Boxicons' `bxl-*`, Bootstrap, Iconoir, Myna UI and Lucide glyphs such as `github`, `apple`, `figma`, `youtube`) and the marks in the brand marks set (`customized`) are the same kind of material. Every such logo is a trademark of its owner. They are included only so a build can identify the service or product each one depicts. The icon licences above cover the copyright in the SVG drawings only; they do not license the marks, and no use of a mark may suggest endorsement by or affiliation with its owner.

## Fonts

IcoLab's `index.html` links DM Sans and JetBrains Mono from Google Fonts at run time. No font file is bundled in this pack.

## Licence texts

MIT, for Tabler, Phosphor, Bootstrap Icons, Heroicons, Iconoir, Boxicons, Myna UI, LobeHub (and the 138 LobeHub icons in the brand marks set) and the Feather portions of Lucide, each with its copyright line above:

> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

ISC, for Lucide (and the brand marks set's `link`), with its copyright line above:

> Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.
>
> THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

CC BY 4.0: the full text is at the address in the table.

## Removed from the pack

- Remix Icon (`ri`, 3,244 icons, `set-ri.json.gz`). The archive is `@iconify-json/ri` 1.2.10 (published 2026-02-10): its 3,244 names and every drawing match that release exactly (3,229 icons and 15 aliases). That release labels itself Remix Icon 4.8.0 under Apache-2.0, but it also carries, as hidden icons, the 41 icons that first appeared in Remix Icon 4.9.0 (2026-01-27) and 4.9.1 (2026-01-29), for example `brain-4-fill`, `qwen-ai-line` and `zhipu-ai-fill`, and IcoLab's build kept them. Remix Icon 4.8.0 (2025-12-30) is the last release whose `License` file is Apache-2.0; 4.9.0 and later ship the Remix Icon License v1.0 (January 2026), which forbids using the icons in a competing icon library or icon set. The bundled copy is therefore not an Apache-2.0 release, and the set was removed.
- 289 of the Customized set's 428 icons. The set holds third-party brand marks and the owner's interface glyphs with no recorded source. An icon was kept only when its path data is identical to an icon in a set credited above (138 LobeHub icons, 1 Lucide icon); every other icon was removed. The set is now labelled "Brand marks (from LobeHub and Lucide)" with the licence "MIT (LobeHub), ISC (Lucide)" (it was "Customized", "Your project"); its prefix stays `customized`, and IcoLab's build keeps only the names in `tools/custom-keep.json`. The kept icons carry the LobeHub and Lucide notices above.

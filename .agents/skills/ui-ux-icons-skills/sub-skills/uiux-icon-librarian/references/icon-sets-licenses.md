# Icon Sets and Licenses

The 11 sets in the bundled dataset (36,769 icons total; counts and licenses
verified in the IcoLab build against each project's LICENSE, the npm
registry, and Iconify's registry). Data format per set:
`{ prefix, name, license, styles, categories, icons: [name, body, w, h,
style, category, tags] }`, every body normalized to currentColor.

| prefix | Set | License | Count | Styles | Notes |
| --- | --- | --- | --- | --- | --- |
| `lucide` | Lucide | ISC | 2,023 | default, fill, line, outline | Reference set; carries real upstream tags |
| `tabler` | Tabler | MIT | 6,378 | broken, default, fill, light, line, outline | Largest consistent line set |
| `ph` | Phosphor | MIT | 9,198 | bold, broken, default, duotone, fill, light | Six weights |
| `bi` | Bootstrap | MIT | 2,090 | bold, default, fill, line | Ubiquitous |
| `heroicons` | Heroicons | MIT | 1,297 | default, fill, line | Tailwind team; outline/solid/mini |
| `iconoir` | Iconoir | MIT | 2,020 | broken, default, fill, light, line, outline | Premium line aesthetic |
| `solar` | Solar | **CC BY 4.0** | 7,410 | bold, bold-duotone, broken, line, line-duotone, outline | **Attribution required** |
| `bx` | Boxicons | MIT | 2,423 | bold, default, fill, outline | Broad general-purpose |
| `mynaui` | Myna UI | MIT | 2,888 | bold, broken, default, fill, line | Modern line set |
| `lobehub` | LobeHub AI | MIT (collection) | 903 | brand, color, default, text | AI/LLM brand logos; **marks are trademarks** |
| `customized` | Brand marks (from LobeHub and Lucide) | MIT (138 LobeHub icons), ISC (`link`, Lucide) | 139 | default | Brand marks from the user's uploaded icons, kept only where the path data matches a LobeHub or Lucide icon; provider marks are trademarks |

Remix Icon is not bundled: the copy the pack had carried icons released
under the Remix Icon License v1.0, which forbids use in a competing icon
library (see the pack's `CREDITS.md`).

## The two obligations that travel with shipped icons

1. **Solar = CC BY 4.0.** Any product shipping Solar icons must visibly
   credit "Solar Icons by 480 Design" (an about page, footer, or licenses
   file). If credit is impossible, do not ship Solar; pick another set.
2. **LobeHub AI = trademarks.** The MIT license covers the SVG files; the
   marks themselves are brand trademarks. Nominative use only: use the
   OpenAI mark to indicate OpenAI, never to brand your own product or imply
   endorsement.

Everything else (MIT / ISC) needs only license-text
preservation per its terms; a LICENSES section listing the sets used
satisfies all of them at once.

## Choosing a set

- Line UI chrome: lucide (tight, tagged) or tabler (largest coverage).
- Multiple weights in one family: ph (six weights) or solar (if credit is
  acceptable).
- Fill-forward or duotone looks: solar bold-duotone, bx.
- AI/LLM provider logos: lobehub (`customized` holds the same LobeHub
  drawings under the user's own names).
- Match the theme: kits default to stroke-driven icons
  (`--icon-stroke`), which favors line sets; fill sets ignore stroke width
  by nature.

## Category system

Every icon carries a category (about 28 auto-classified buckets, for
example "Arrows & Direction", "Files & Folders", "Weather"; Lucide also has
real upstream tags; Customized keeps its source labels). `categories`
prints facet counts; `search --category` filters by substring.

# Third-Party Licenses & Attribution

IcoLab bundles icon data from the sets below. Each set's SVG geometry remains
under its own license; this file preserves the required notices. The IcoLab
application code itself is separate from these bundled assets. The bundled MCP
server (`mcp/`) surfaces each icon's license via `get_icon_svg`, so the same
terms carry through when an agent pulls an icon.

All icon bodies are stored in `public/data/set-*.json` in a normalized form
(inner SVG markup using `currentColor`), derived from the upstream packages via
`tools/build-data.mjs`. Deriving/redistributing is permitted under each license
below; where a license requires attribution or change-notes, that obligation is
recorded here.

## Bundled sets

| Set | Package / Source | License | Attribution required? |
|---|---|---|---|
| Lucide | `@iconify-json/lucide` (lucide-icons/lucide) | ISC | No (preserve notice) |
| Tabler | `@iconify-json/tabler` (tabler/tabler-icons) | MIT | No (preserve notice) |
| Phosphor | `@iconify-json/ph` (phosphor-icons) | MIT | No (preserve notice) |
| Bootstrap Icons | `@iconify-json/bi` (twbs/icons) | MIT | No (preserve notice) |
| Heroicons | `@iconify-json/heroicons` (tailwindlabs/heroicons) | MIT | No (preserve notice) |
| Iconoir | `@iconify-json/iconoir` (iconoir-icons/iconoir) | MIT | No (preserve notice) |
| Solar | `@iconify-json/solar` (480-Design/Solar-Icon-Set) | **CC BY 4.0** | **Yes - visible credit to "Solar Icons by 480 Design" required** |
| Boxicons | `@iconify-json/bx` (atisawd/boxicons) | MIT | No (preserve notice) |
| Myna UI | `@iconify-json/mynaui` (praveenjuge/mynaui-icons) | MIT | No (preserve notice) |
| LobeHub AI | `@lobehub/icons-static-svg` (lobehub/lobe-icons) | MIT (see trademark note) | See trademark note |
| Brand marks (from LobeHub and Lucide), prefix `customized` | The owner's uploaded `index.ts`; only the 139 icons whose path data matches LobeHub (138) or Lucide (1, `link`) are kept | MIT (LobeHub icons), ISC (`link`) | As LobeHub and Lucide above |

## Important obligations

**Solar (CC BY 4.0) - attribution is mandatory.** Unlike the MIT/ISC
sets, Creative Commons Attribution 4.0 requires you to visibly credit the
creator wherever the icons appear in a shipped product. Include, e.g.:
"Solar icons by 480 Design (CC BY 4.0)." If you cannot provide that credit in
your product, remove the Solar set (`public/data/set-solar.json` and its
manifest entry) before shipping.

**LobeHub AI brand logos - trademarks.** The LobeHub *collection* is MIT, and
that covers copying/redistributing the SVG files. It does **not** grant rights
to the underlying brand marks: each logo (OpenAI, Anthropic, Google, etc.) is a
trademark of its owner. Use these logos only for nominative/identification
purposes (labeling an integration with a provider), never in a way that implies
endorsement or affiliation. This is a trademark matter, separate from the MIT
copyright license.

**Remix Icon removed.** The bundled `@iconify-json/ri` 1.2.10 data carried 41
icons first released in Remix Icon 4.9.0 and 4.9.1, which ship under the Remix
Icon License v1.0 (January 2026) rather than Apache-2.0; that licence forbids
use in a competing icon library, so the set is not bundled. See the pack's
`CREDITS.md`.

## Verified sourcing

License and icon-count facts above were verified against primary/authoritative
sources during the build:
- Iconify `icon-sets` collections registry (github.com/iconify/icon-sets) - cross-set license + count reference.
- Each project's own LICENSE / package.json (lucide, tabler, iconoir, lobe-icons, etc.).
- npm registry metadata for each `@iconify-json/*` package (license field).

See `BUILD_NOTES.md` for the full dependency-licensing determination under the
project's distribution-vs-SaaS policy.

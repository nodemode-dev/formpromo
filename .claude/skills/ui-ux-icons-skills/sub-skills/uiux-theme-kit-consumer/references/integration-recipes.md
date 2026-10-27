# Integration Recipes

How to wear a kit in common stacks. In every recipe the invariants are the
same: tokens.css first, glass.css second, data attributes on `<html>`,
background mounted once on `body`, UI above z 0, all styling via tokens.

## Static HTML / no build step

Copy the kit folder next to `index.html` and use the skeleton from
`kit-contract.md`. `background.js` and `icons.js` are plain ES modules;
`<script type="module">` is enough. This is also the fastest way to smoke a
kit: serve the folder (`python3 -m http.server`) and open `demo.html`.

## Vite + TypeScript (the repos' own stack)

```ts
// main.ts
import "./theme/tokens.css";
import "./theme/glass.css";
import { mountBackground } from "./theme/background.js";
import { icon } from "./theme/icons.js";

const dispose = mountBackground(document.body);
document.body.classList.add("tz-scope");
```

- Put the kit under `src/theme/`. Vite serves the CSS in order of import.
- For TS strictness, declare the JS modules:
  `declare module "./theme/background.js" { export function mountBackground(host: HTMLElement, cfg?: object): () => void; export const DEFAULT_CONFIG: Record<string, unknown>; }`
  and similarly `icon(name: string, opts?: { size?: number; stroke?: number }): string` for icons.js.
- Set the `<html>` data attributes in `index.html`, not at runtime, to
  avoid a first-paint flash.

## React notes

- Keep tokens.css and glass.css as global stylesheets; do not convert to
  CSS-in-JS (that breaks the retheme-by-variables contract).
- Mount the background once in a top-level effect and dispose on unmount:

```tsx
useEffect(() => mountBackground(document.body), []);
```

- Icons: `dangerouslySetInnerHTML={{ __html: icon("download") }}` inside a
  `<span className="icon">`, or pre-generate a typed component wrapper.
  Bodies are trusted local strings from the kit, not user input.
- Panel anatomy stays as classes (`glass tz-panel` etc.); build small
  `Panel`, `Row`, `Btn` wrappers that emit the exact markup from demo.html.

## Retheming (same components, new look)

Override variables after tokens.css; touch nothing else:

```css
:root { --accent: #22c55e; --accent-2: #4ade80; --glass-blur: 24px; }
```

The background re-reads `--accent` on its own; icons inherit via
currentColor. For a full retheme, generate a new kit from an edited
`theme.json` (see `uiux-theme-kit-authoring`) and swap the files; the class
markup does not change, which is the entire point of the contract.

## Swapping kits at runtime

Load the new kit's tokens.css and glass.css (replace the `<link>` hrefs or
swap injected style text), update the `<html>` data attributes to the new
kit's values, dispose and re-mount the background with the new module. The
seven filenames are stable across kits, so a kit is a folder-shaped
interface.

## Fonts

tokens.css references families (for example Inter, JetBrains Mono) but does
not embed font files. Self-host or link the families in the head before
tokens.css, or accept the fallback stacks. Do not substitute different
families to "match better"; the stack in `--font-ui` is the design.

## Reduced motion

Honor `prefers-reduced-motion` by mounting with
`mountBackground(document.body, { enabled: false })` (v1.1.3 modules gate
the frame loop and hide the canvas when disabled) or by skipping the mount;
keep the rest of the theme intact.

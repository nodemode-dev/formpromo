// Applies the computed theme to the live document: writes every token as an
// inline CSS custom property on :root and sets the behavior data-attributes.
// Because the app chrome itself is built from .glass / .tz-* / .icon, the
// whole app becomes the live preview of the spec being edited.

import type { Engine } from "../../engine";
import { computeTheme } from "../../engine/export/tokens";

export function bindThemeToDocument(engine: Engine): void {
  const rootEl = document.documentElement;

  const apply = (): void => {
    const { vars, attrs } = computeTheme(engine.spec);
    for (const [k, v] of Object.entries(vars)) rootEl.style.setProperty(k, v);
    for (const [k, v] of Object.entries(attrs)) rootEl.setAttribute(k, v);
  };

  apply();
  engine.events.on("change", apply);
  engine.events.on("replace", apply);
}

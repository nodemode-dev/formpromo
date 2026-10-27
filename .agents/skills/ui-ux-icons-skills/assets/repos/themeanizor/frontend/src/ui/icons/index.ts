// Icon helper for the app chrome. Every icon is inline currentColor SVG:
// builtin glyphs plus any user glyphs added from the icon library or SVG
// uploads (user glyphs win on name collisions, so you can reskin the app's
// own icons). Size/stroke/color come from the icon tokens via CSS
// (.icon svg { width/height/stroke-width }), so everything restyles live.

import { resolveGlyph, glyphSvg, GLYPHS } from "../../lib/glyphs";
import type { CustomGlyph } from "../../engine/spec";

let customs: CustomGlyph[] = [];

/** Called by the app whenever the spec changes so icons resolve live. */
export function setCustomGlyphs(list: CustomGlyph[]): void {
  customs = list;
}

/** Every glyph name currently available (builtin + custom). */
export function allGlyphNames(): string[] {
  const names = new Set<string>(Object.keys(GLYPHS));
  for (const c of customs) names.add(c.name);
  return [...names].sort();
}

/** Themed icon: sized/stroked/colored by the icon tokens. */
export function icon(name: string): string {
  return `<span class="icon">${glyphSvg(resolveGlyph(name, customs))}</span>`;
}

/** Fixed-size icon for app chrome that must not scale with the theme
    (e.g. the header logo, resize grips). */
export function fixedIcon(name: string, size = 16, stroke = 1.8): string {
  return `<span class="icon fixed">${glyphSvg(resolveGlyph(name, customs), size, stroke)}</span>`;
}

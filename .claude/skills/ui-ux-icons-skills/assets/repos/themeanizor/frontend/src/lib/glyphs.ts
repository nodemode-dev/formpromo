// Hand-authored icon glyphs on a 24px grid — inner SVG markup only, no
// wrapper. Round caps/joins, drawn for currentColor stroke. Shared by the
// app's icon helper (src/ui/icons) and the icons.js exporter, so the icons
// you preview are the icons you ship. No icon-library dependencies.

export const GLYPHS: Record<string, string> = {
  logo: `<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M8.2 15.5V8.5l3.8 4 3.8-4v7"/>`,
  undo: `<path d="M8.5 5.5L4.5 9.5l4 4"/><path d="M4.5 9.5h9a5.5 5.5 0 0 1 0 11H9"/>`,
  redo: `<path d="M15.5 5.5l4 4-4 4"/><path d="M19.5 9.5h-9a5.5 5.5 0 0 0 0 11H15"/>`,
  download: `<path d="M12 3.5v11M7.5 10.5l4.5 4.5 4.5-4.5M4.5 20h15"/>`,
  upload: `<path d="M12 15.5v-11M7.5 8.5L12 4l4.5 4.5M4.5 20h15"/>`,
  reset: `<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.8 3.6v3.6h-3.6"/>`,
  chevron: `<path d="M8.5 5.5l7 6.5-7 6.5"/>`,
  chevronDown: `<path d="M5.5 9l6.5 7 6.5-7"/>`,
  close: `<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>`,
  plus: `<path d="M12 5v14M5 12h14"/>`,
  check: `<path d="M4.5 12.8l4.6 4.6L19.5 7"/>`,
  trash: `<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/><path d="M10 11v5.5M14 11v5.5"/>`,
  copy: `<rect x="9" y="9" width="11.5" height="11.5" rx="2.5"/><path d="M5 14.5V5.5A2 2 0 0 1 7 3.5h9"/>`,
  move: `<path d="M12 2.5v19M2.5 12h19M12 2.5L9.5 5M12 2.5L14.5 5M12 21.5L9.5 19M12 21.5l2.5-2.5M2.5 12L5 9.5M2.5 12L5 14.5M21.5 12L19 9.5M21.5 12L19 14.5"/>`,
  palette: `<path d="M12 3a9 9 0 1 0 .4 18c1.5 0 2.1-.9 2.1-1.9 0-.9-.6-1.3-.6-2.1 0-.9.7-1.5 1.7-1.5h1.9A3.5 3.5 0 0 0 21 12a9 9 0 0 0-9-9z"/><circle cx="7.6" cy="12.4" r="1.1" fill="currentColor" stroke="none"/><circle cx="9.3" cy="8" r="1.1" fill="currentColor" stroke="none"/><circle cx="13.8" cy="6.9" r="1.1" fill="currentColor" stroke="none"/><circle cx="17.2" cy="9.6" r="1.1" fill="currentColor" stroke="none"/>`,
  glass: `<rect x="3.5" y="5" width="17" height="14" rx="4"/><path d="M6.5 8.5c1.5-1.3 4-1.6 6-1"/>`,
  grid: `<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>`,
  type: `<path d="M5 7V4.5h14V7M12 4.5v15M9 19.5h6"/>`,
  shapes: `<circle cx="8" cy="8.5" r="4.5"/><rect x="11.5" y="11.5" width="9" height="9" rx="2"/>`,
  panel: `<rect x="3.5" y="4" width="17" height="16" rx="3.5"/><path d="M3.5 9.5h17"/><path d="M7 6.8h5"/>`,
  stage: `<rect x="3" y="4.5" width="18" height="12" rx="2.5"/><path d="M8.5 20.5h7M12 16.5v4"/>`,
  cursor: `<path d="M5.5 4.5l13 5.6-5.6 1.9-1.9 5.6z"/><path d="M12.9 12l5 5"/>`,
  image: `<rect x="3" y="4.5" width="18" height="15" rx="3"/><circle cx="8.7" cy="9.6" r="1.7"/><path d="M4.5 17.5l4.6-4.6c.5-.5 1.3-.5 1.8 0l2.1 2.1 2.6-2.6c.5-.5 1.3-.5 1.8 0l3.6 3.6"/>`,
  video: `<rect x="2.75" y="5.5" width="13" height="13" rx="3"/><path d="M15.75 10.2l4.2-2.6c.5-.3 1.05.06 1.05.63v7.54c0 .57-.55.93-1.05.63l-4.2-2.6z"/>`,
  audio: `<path d="M4 10v4M8 7.5v9M12 4.5v15M16 8v8M20 10.5v3"/>`,
  browser: `<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 8.5h18M6.2 6.3h.01M8.7 6.3h.01"/>`,
  note: `<path d="M5 4.5h14v11l-4 4H5z"/><path d="M15 19.5v-4h4M8 9h8M8 12.5h5"/>`,
  play: `<path d="M8 5.5l11 6.5-11 6.5z"/>`,
  sliders: `<path d="M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="17" r="2"/>`,
  export: `<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>`,
  star: `<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>`,
  folder: `<path d="M3 7A2.25 2.25 0 0 1 5.25 4.75h3.4c.6 0 1.17.24 1.6.66l1.2 1.34h7.3A2.25 2.25 0 0 1 21 9v8A2.25 2.25 0 0 1 18.75 19.25H5.25A2.25 2.25 0 0 1 3 17z"/>`,
  search: `<circle cx="10.8" cy="10.8" r="6.3"/><path d="M20 20l-4.5-4.5"/>`,
  wave: `<path d="M3 12c1.8 0 1.8-5 3.6-5s1.8 8 3.6 8 1.8-10 3.6-10 1.8 12 3.6 12S19.2 12 21 12"/>`,
  dot: `<circle cx="12" cy="12" r="5" fill="currentColor" stroke="none"/>`,
  minus: `<path d="M5.5 12h13"/>`,
  fit: `<path d="M9 4H5.5A1.5 1.5 0 0 0 4 5.5V9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15M15 20h3.5a1.5 1.5 0 0 0 1.5-1.5V15"/><rect x="8.75" y="8.75" width="6.5" height="6.5" rx="1.5"/>`,
  map: `<path d="M9 4.75L4.6 6.4a1 1 0 0 0-.6.93V18.2a.7.7 0 0 0 .95.65L9 17.25l6 2 4.4-1.65a1 1 0 0 0 .6-.93V5.8a.7.7 0 0 0-.95-.65L15 6.75zM9 4.75v12.5M15 6.75v12.5"/>`,
  library: `<path d="M4.5 4.5h3v15h-3zM10 4.5h3v15h-3z"/><path d="M15.2 5.6l3-.7 3.3 14.1-3 .7z"/>`,
  save: `<path d="M5.5 4h10L20 8.5V18.5A1.5 1.5 0 0 1 18.5 20h-13A1.5 1.5 0 0 1 4 18.5v-13A1.5 1.5 0 0 1 5.5 4z"/><path d="M8 4v4.5h7V4M8 20v-6h8v6"/>`,
  refresh: `<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.7 3.8v3.5h-3.5"/>`,
  swatch: `<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h4A1.5 1.5 0 0 1 11 5.5V16a3.5 3.5 0 1 1-7 0z"/><path d="M11 9.5l3.2-3.2a1.5 1.5 0 0 1 2.1 0l2.4 2.4a1.5 1.5 0 0 1 0 2.1L11 18.6M7.5 16h.01"/>`,
  shape: `<circle cx="8.2" cy="8.2" r="4.2"/><path d="M12.5 12.5H20V20h-7.5z"/>`,
};

export type GlyphName = keyof typeof GLYPHS;

export interface GlyphDef {
  body: string;
  w: number;
  h: number;
}

/** Resolve a glyph by name: user glyphs (from the icon library / uploads)
    take precedence, so a custom glyph named like a builtin (e.g. "download")
    replaces that icon everywhere — app chrome, panels and exports alike. */
export function resolveGlyph(
  name: string,
  customs?: { name: string; body: string; w: number; h: number }[]
): GlyphDef {
  const c = customs?.find((g) => g.name === name);
  if (c) return { body: c.body, w: c.w, h: c.h };
  return { body: GLYPHS[name] ?? GLYPHS.dot, w: 24, h: 24 };
}

/** Wrap a glyph definition as a full SVG. Omitting size/stroke leaves them
    to CSS (width/height/stroke-width via the icon tokens). */
export function glyphSvg(def: GlyphDef, size?: number, stroke?: number): string {
  const dim = size ? ` width="${size}" height="${size}"` : "";
  const sw = stroke ? ` stroke-width="${stroke}"` : "";
  return `<svg viewBox="0 0 ${def.w} ${def.h}"${dim} fill="none" stroke="currentColor"${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${def.body}</svg>`;
}

export function svgFor(name: string, size?: number, stroke?: number): string {
  return glyphSvg(resolveGlyph(name), size, stroke);
}

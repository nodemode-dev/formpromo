// Turns an engine Icon into SVG markup and various export formats.
// Icon bodies already use currentColor, so color follows the container's
// `color` CSS. We optionally coerce stroke-only rendering.

import type { Icon } from '../engine/types.ts';

export function svgMarkup(ic: Icon, size: number, strokeOnly = false): string {
  let body = ic.body;
  if (strokeOnly) {
    // Best-effort: make filled shapes render as outlines. Only applied when the
    // user opts in; sets like Solar-bold won't have stroke geometry, so this is
    // a visual approximation, not a guarantee.
    body = body
      .replace(/fill="currentColor"/g, 'fill="none"')
      .replace(/<(path|circle|rect|ellipse|polygon|polyline|line)\b/g,
        '<$1 stroke="currentColor" stroke-width="1.5" ');
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ic.w} ${ic.h}" width="${size}" height="${size}" fill="currentColor" aria-hidden="true">${body}</svg>`;
}

/** Full standalone SVG file text (for download / copy-as-svg). */
export function svgFile(ic: Icon): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ic.w} ${ic.h}" width="${ic.w}" height="${ic.h}" fill="currentColor">\n  ${ic.body}\n</svg>\n`;
}

/** JSX snippet for pasting into React. */
export function jsxSnippet(ic: Icon): string {
  const body = ic.body
    .replace(/stroke-width=/g, 'strokeWidth=')
    .replace(/stroke-linecap=/g, 'strokeLinecap=')
    .replace(/stroke-linejoin=/g, 'strokeLinejoin=')
    .replace(/fill-rule=/g, 'fillRule=')
    .replace(/clip-rule=/g, 'clipRule=')
    .replace(/class=/g, 'className=');
  const comp = pascal(`${ic.prefix}-${ic.name}`);
  return `export const ${comp} = (props) => (\n  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ic.w} ${ic.h}" width="1em" height="1em" fill="currentColor" {...props}>${body}</svg>\n);\n`;
}

export function dataUri(ic: Icon): string {
  const svg = svgFile(ic).trim();
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function pascal(s: string): string {
  return s
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join('');
}

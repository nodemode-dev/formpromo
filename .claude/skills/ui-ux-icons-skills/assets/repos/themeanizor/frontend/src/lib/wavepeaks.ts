// Waveform helpers shared by the live audio element (canvas) and the demo
// exporter (static SVG). synthPeaks gives a deterministic, musical-looking
// envelope so waveform styling is editable before any audio is loaded.

import type { WaveSpec } from "../engine/spec";

export function synthPeaks(n: number, seed = 7): number[] {
  const out: number[] = [];
  let s = seed >>> 0;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const envelope =
      0.35 +
      0.65 *
        Math.abs(
          Math.sin(t * Math.PI * 2.2) * 0.6 +
            Math.sin(t * Math.PI * 9 + 1.7) * 0.25 +
            Math.sin(t * Math.PI * 23 + 0.4) * 0.15
        );
    out.push(Math.min(1, Math.max(0.06, envelope * (0.55 + 0.45 * rnd()))));
  }
  return out;
}

/** Render peaks as a static SVG (used by the exported demo.html). */
export function waveSvg(peaks: number[], w: number, h: number, wave: WaveSpec, color: string): string {
  const step = wave.barW + wave.gap;
  const count = Math.max(4, Math.floor(w / step));
  const parts: string[] = [];
  const pick = (i: number) => peaks[Math.floor((i / count) * peaks.length)] ?? 0.3;

  if (wave.style === "line") {
    const pts: string[] = [];
    for (let i = 0; i <= count; i++) {
      const x = i * step;
      const y = h / 2 + (pick(i) - 0.5) * h * 0.9 * (i % 2 === 0 ? 1 : -1);
      pts.push(`${Math.round(x)},${Math.round(y)}`);
    }
    parts.push(
      `<polyline points="${pts.join(" ")}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`
    );
  } else {
    for (let i = 0; i < count; i++) {
      const p = pick(i);
      const x = i * step;
      if (wave.style === "mirror") {
        const bh = Math.max(2, p * h * 0.92);
        parts.push(
          `<rect x="${x}" y="${(h - bh) / 2}" width="${wave.barW}" height="${bh.toFixed(1)}" rx="${wave.round}" fill="${color}"/>`
        );
      } else {
        const bh = Math.max(2, p * h * 0.95);
        parts.push(
          `<rect x="${x}" y="${(h - bh).toFixed(1)}" width="${wave.barW}" height="${bh.toFixed(1)}" rx="${wave.round}" fill="${color}"/>`
        );
      }
    }
  }
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true">${parts.join("")}</svg>`;
}

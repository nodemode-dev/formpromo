// The icon library: 40,000+ inline currentColor SVG icons across 12 sets
// (bundled from the icolab build under public/icons/). Sets are lazy-loaded
// JSON; each icon is [name, innerSvg, w, h, style, category, keywords].

export interface IconSetMeta {
  prefix: string;
  name: string;
  license: string;
  family: string;
  count: number;
  file: string;
}

export interface IconHit {
  set: string;
  name: string;
  body: string;
  w: number;
  h: number;
  style: string;
  category: string;
}

type RawIcon = [string, string, number, number, string, string, string[]];

interface Manifest {
  total: number;
  sets: IconSetMeta[];
}

const BASE = "/icons";
let manifest: Manifest | null = null;
const loaded = new Map<string, RawIcon[]>();
const loading = new Map<string, Promise<void>>();

export async function loadManifest(): Promise<Manifest> {
  if (manifest) return manifest;
  const res = await fetch(`${BASE}/manifest.json`);
  if (!res.ok) throw new Error("icon manifest unavailable");
  manifest = (await res.json()) as Manifest;
  return manifest;
}

export function isSetLoaded(prefix: string): boolean {
  return loaded.has(prefix);
}

export async function ensureSet(prefix: string): Promise<void> {
  if (loaded.has(prefix)) return;
  const inflight = loading.get(prefix);
  if (inflight) return inflight;
  const p = (async () => {
    const man = await loadManifest();
    const meta = man.sets.find((s) => s.prefix === prefix);
    if (!meta) throw new Error(`unknown icon set: ${prefix}`);
    const res = await fetch(`${BASE}/${meta.file}`);
    if (!res.ok) throw new Error(`failed to load ${meta.file}`);
    const data = await res.json();
    loaded.set(prefix, data.icons as RawIcon[]);
  })();
  loading.set(prefix, p);
  try {
    await p;
  } finally {
    loading.delete(prefix);
  }
}

/** Search across LOADED sets by name + keywords. Case-insensitive tokens. */
export function search(query: string, setFilter = "", limit = 72): IconHit[] {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  const hits: IconHit[] = [];
  for (const [prefix, icons] of loaded) {
    if (setFilter && prefix !== setFilter) continue;
    for (const it of icons) {
      const [name, body, w, h, style, category, keywords] = it;
      if (tokens.length > 0) {
        const hay = (name + " " + (keywords || []).join(" ") + " " + (category || "")).toLowerCase();
        if (!tokens.every((t) => hay.includes(t))) continue;
      }
      hits.push({ set: prefix, name, body, w: w || 24, h: h || 24, style: style || "", category: category || "" });
      if (hits.length >= limit) return hits;
    }
  }
  return hits;
}

/** Normalize an imported body so theme tokens can drive it: optionally strip
    hard-coded stroke-widths (line icons then follow --icon-stroke). */
export function normalizeBody(body: string, adaptStroke: boolean): string {
  let out = body;
  if (adaptStroke) out = out.replace(/\s*stroke-width="[^"]*"/g, "");
  return out;
}

/** Extract {body, w, h} from a raw uploaded/pasted SVG document. */
export function parseSvgUpload(text: string): { body: string; w: number; h: number } | null {
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  const svg = doc.querySelector("svg");
  if (!svg || doc.querySelector("parsererror")) return null;
  let w = 24;
  let h = 24;
  const vb = svg.getAttribute("viewBox");
  if (vb) {
    const parts = vb.split(/[\s,]+/).map(Number);
    if (parts.length === 4) {
      w = parts[2];
      h = parts[3];
    }
  } else {
    w = parseFloat(svg.getAttribute("width") || "24") || 24;
    h = parseFloat(svg.getAttribute("height") || "24") || 24;
  }
  // force currentColor so the glyph follows the theme
  let body = svg.innerHTML
    .replace(/(fill|stroke)="(?!none|currentColor)[^"]*"/g, '$1="currentColor"')
    .trim();
  if (!body) return null;
  return { body, w, h };
}

#!/usr/bin/env node
// Transforms 9 Iconify JSON sets + LobeHub static SVGs + the uploaded custom
// index.ts into per-set JSON data modules the Vite app lazy-loads.
// v2 adds: per-icon category (keyword classifier) + tags (Lucide real tags),
// the "Customized" rebrand with original categories restored, and the N-mark
// rename. Every body uses currentColor for theming.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { classify, CATEGORY_ORDER } from './classify.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(__dirname, 'out');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const SETS = [
  { prefix: 'lucide',   name: 'Lucide',        license: 'ISC',        family: 'line',  accent: '#f97316' },
  { prefix: 'tabler',   name: 'Tabler',        license: 'MIT',        family: 'line',  accent: '#22d3ee' },
  { prefix: 'ph',       name: 'Phosphor',      license: 'MIT',        family: 'multi', accent: '#a78bfa' },
  { prefix: 'bi',       name: 'Bootstrap',     license: 'MIT',        family: 'multi', accent: '#8b5cf6' },
  { prefix: 'heroicons',name: 'Heroicons',     license: 'MIT',        family: 'multi', accent: '#34d399' },
  { prefix: 'iconoir',  name: 'Iconoir',       license: 'MIT',        family: 'line',  accent: '#fb7185' },
  { prefix: 'solar',    name: 'Solar',         license: 'CC-BY-4.0',  family: 'multi', accent: '#fbbf24' },
  { prefix: 'bx',       name: 'Boxicons',      license: 'MIT',        family: 'multi', accent: '#4ade80' },
  { prefix: 'mynaui',   name: 'Myna UI',       license: 'MIT',        family: 'line',  accent: '#f472b6' },
];

const STYLE_RE = /-(bold-duotone|line-duotone|bold|duotone|filled|fill|linear|line|outline|broken|thin|light|regular|solid|two-tone)$/;

function detectStyle(name) {
  const m = name.match(STYLE_RE);
  if (!m) return 'default';
  let s = m[1];
  if (s === 'filled' || s === 'solid') s = 'fill';
  if (s === 'linear') s = 'line';
  return s;
}

function resolveBody(data, key, seen = new Set()) {
  if (seen.has(key)) return null;
  seen.add(key);
  if (data.icons[key]) return data.icons[key];
  const alias = data.aliases && data.aliases[key];
  if (alias && alias.parent) {
    const parent = resolveBody(data, alias.parent, seen);
    return parent ? { ...parent, ...alias } : null;
  }
  return null;
}

let LUCIDE_TAGS = {};
try {
  LUCIDE_TAGS = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'node_modules/lucide-static/tags.json'), 'utf8'));
} catch {}

const manifest = [];
let grandTotal = 0;

function writeSet(meta, icons, extra = {}) {
  const catCounts = {};
  for (const it of icons) catCounts[it[5]] = (catCounts[it[5]] || 0) + 1;
  const cats = CATEGORY_ORDER.filter((c) => catCounts[c]).map((c) => [c, catCounts[c]]);
  const styleCounts = {};
  for (const it of icons) styleCounts[it[4]] = (styleCounts[it[4]] || 0) + 1;

  const outFile = path.join(OUT, `set-${meta.prefix}.json`);
  fs.writeFileSync(outFile, JSON.stringify({
    prefix: meta.prefix, name: meta.name, license: meta.license,
    family: meta.family, accent: meta.accent,
    width: meta.width, height: meta.height,
    styles: Object.keys(styleCounts).sort(),
    categories: cats, icons, ...extra,
  }));
  const bytes = fs.statSync(outFile).size;
  manifest.push({
    prefix: meta.prefix, name: meta.name, license: meta.license,
    family: meta.family, accent: meta.accent,
    count: icons.length, styles: Object.keys(styleCounts).sort(),
    categories: cats.length, bytes, file: `set-${meta.prefix}.json`,
    ...(extra.note ? { note: extra.note } : {}),
  });
  grandTotal += icons.length;
  console.log(`${meta.name.padEnd(12)} ${String(icons.length).padStart(5)} icons  ${(bytes/1024).toFixed(0).padStart(5)}KB  cats=${cats.length}  styles=[${Object.keys(styleCounts).join(',')}]`);
}

for (const set of SETS) {
  const jsonPath = path.resolve(__dirname, 'node_modules', '@iconify-json', set.prefix, 'icons.json');
  const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  const dw = data.width || 24, dh = data.height || 24;
  const allKeys = [...Object.keys(data.icons || {}), ...Object.keys(data.aliases || {})];
  const icons = [];
  for (const key of allKeys) {
    const ico = resolveBody(data, key);
    if (!ico || !ico.body) continue;
    const style = detectStyle(key);
    let tags = [];
    if (set.prefix === 'lucide') {
      const base = key.replace(STYLE_RE, '');
      tags = LUCIDE_TAGS[base] || LUCIDE_TAGS[key] || [];
    }
    const cat = classify(key, tags);
    icons.push([key, ico.body, ico.width || dw, ico.height || dh, style, cat, tags]);
  }
  icons.sort((a, b) => a[0].localeCompare(b[0]));
  writeSet({ ...set, width: dw, height: dh }, icons);
}

(() => {
  const dir = path.resolve(__dirname, 'node_modules', '@lobehub/icons-static-svg', 'icons');
  if (!fs.existsSync(dir)) { console.log('LobeHub dir missing, skipping'); return; }
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.svg'));
  const icons = [];
  for (const f of files) {
    const raw = fs.readFileSync(path.join(dir, f), 'utf8');
    const vb = raw.match(/viewBox=["']([^"']+)["']/);
    let w = 24, h = 24;
    if (vb) { const p = vb[1].split(/\s+/).map(Number); if (p.length === 4) { w = p[2]; h = p[3]; } }
    const inner = raw.replace(/<\?xml[\s\S]*?\?>/g, '').replace(/<svg[^>]*>/i, '').replace(/<\/svg>/i, '').trim();
    const base = f.replace(/\.svg$/, '');
    const sm = base.match(/-(color|mono|text|brand|combine|avatar)$/);
    const style = sm ? sm[1] : 'default';
    icons.push([base, inner, w, h, style, 'Social & Brands', []]);
  }
  icons.sort((a, b) => a[0].localeCompare(b[0]));
  writeSet({ prefix: 'lobehub', name: 'LobeHub AI', license: 'MIT', family: 'brand', accent: '#e879f9', width: 24, height: 24 }, icons, { note: 'brand logos are trademarks of their owners' });
})();

(() => {
  const customPath = path.resolve(__dirname, 'custom-index.ts');
  if (!fs.existsSync(customPath)) { console.log('Customized  (no custom-index.ts — skipping)'); return; }
  const src = fs.readFileSync(customPath, 'utf8');
  const start = src.indexOf('export const ICONS');
  const braceStart = src.indexOf('{', start);
  let depth = 0, end = -1;
  for (let i = braceStart; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') { depth--; if (depth === 0) { end = i; break; } }
  }
  const block = src.slice(braceStart + 1, end);
  const re = /(?:^|\n)\s*(?:\/\/[^\n]*\n\s*)?['"]?([A-Za-z0-9_]+)['"]?\s*:\s*`([\s\S]*?)`/g;

  let catMap = {};
  try { catMap = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'custom-categories.json'), 'utf8')); } catch {}

  const RENAME = { logo: 'custom-n-mark' };
  const KEEP = new Set(JSON.parse(fs.readFileSync(path.resolve(__dirname, 'custom-keep.json'), 'utf8')));

  const icons = [];
  let m;
  while ((m = re.exec(block)) !== null) {
    let name = m[1];
    const svg = m[2];
    if (!svg.includes('<svg')) continue;
    const vb = svg.match(/viewBox=["']([^"']+)["']/);
    let w = 24, h = 24;
    if (vb) { const p = vb[1].split(/\s+/).map(Number); if (p.length === 4) { w = p[2]; h = p[3]; } }
    const inner = svg.replace(/<svg[^>]*>/i, '').replace(/<\/svg>/i, '').trim();
    let origCat = catMap[name] || 'General';
    // scrub any category label mentioning node-graph branding into neutral wording
    origCat = origCat.replace(/Node Types - /g, '').replace(/Canvas Node Icons/g, 'Canvas & Nodes').replace(/Workflow specific/g, 'Workflow');
    if (RENAME[name]) name = RENAME[name];
    if (!KEEP.has(name)) continue;
    icons.push([name, inner, w, h, 'default', origCat, []]);
  }
  icons.sort((a, b) => a[0].localeCompare(b[0]));

  const catCounts = {};
  for (const it of icons) catCounts[it[5]] = (catCounts[it[5]] || 0) + 1;
  const cats = Object.keys(catCounts).sort().map((c) => [c, catCounts[c]]);

  const outFile = path.join(OUT, 'set-customized.json');
  fs.writeFileSync(outFile, JSON.stringify({
    prefix: 'customized', name: 'Brand marks (from LobeHub and Lucide)', license: 'MIT (LobeHub), ISC (Lucide)',
    family: 'custom', accent: '#f97316', width: 24, height: 24,
    styles: ['default'], categories: cats, icons,
  }));
  const bytes = fs.statSync(outFile).size;
  manifest.unshift({
    prefix: 'customized', name: 'Brand marks (from LobeHub and Lucide)', license: 'MIT (LobeHub), ISC (Lucide)', family: 'custom',
    accent: '#f97316', count: icons.length, styles: ['default'],
    categories: cats.length, bytes, file: 'set-customized.json',
  });
  grandTotal += icons.length;
  console.log(`${'Customized'.padEnd(12)} ${String(icons.length).padStart(5)} icons  ${(bytes/1024).toFixed(0).padStart(5)}KB  cats=${cats.length}  (brand marks)`);
})();

fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({
  generated: new Date().toISOString(),
  total: grandTotal,
  categoryOrder: CATEGORY_ORDER,
  sets: manifest,
}, null, 2));

console.log('\n' + '='.repeat(52));
console.log(`TOTAL: ${grandTotal} icons across ${manifest.length} sets`);
console.log(`Output: ${OUT}`);

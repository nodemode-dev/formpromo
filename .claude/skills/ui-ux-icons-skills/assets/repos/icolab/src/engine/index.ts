// IcoLab power engine — headless, framework-free, DOM-free.
// Owns: the manifest, lazily-loaded sets, the search/filter pipeline, groups,
// multi-selection, and view state. The UI renders engine state and dispatches
// actions; the engine never reaches into the UI. Emits events on change.

import { Emitter } from './events.ts';
import { loadJSON, saveJSON, saveStr, loadStr } from './storage.ts';
import type {
  Manifest, SetMeta, Icon, LoadedSet, RawIcon, Group, ViewState, SizePreset,
  CategoryCount,
} from './types.ts';

const DATA_BASE = 'data';
const GROUPS_KEY = 'icolab.groups';
const VIEW_KEY = 'icolab.view';

interface EngineEvents {
  ready: Manifest;
  'set-loading': { prefix: string };
  'set-loaded': { prefix: string };
  'view-change': ViewState;
  'groups-change': Group[];
  'selection-change': Set<string>;
  results: { icons: Icon[]; total: number };
  error: { message: string };
}

const DEFAULT_VIEW: ViewState = {
  query: '',
  activeSet: 'all',
  activeGroup: null,
  styleFilter: 'all',
  catFilter: 'all',
  size: 'md',
  color: '#F3710D',   // default icon color
  bg: 'app',
  strokeOnly: false,
};

export class Engine extends Emitter<EngineEvents> {
  manifest: Manifest | null = null;
  private sets = new Map<string, LoadedSet>();
  private loading = new Map<string, Promise<LoadedSet>>();
  private index = new Map<string, Icon>();     // id -> icon (for groups across sets)
  view: ViewState;
  groups: Group[];
  /** Multi-select: icon ids currently checked in the grid. */
  selection = new Set<string>();

  constructor() {
    super();
    this.view = { ...DEFAULT_VIEW, ...loadJSON<Partial<ViewState>>(VIEW_KEY, {}) };
    this.groups = loadJSON<Group[]>(GROUPS_KEY, []);
  }

  // ---- bootstrap -------------------------------------------------------
  async init(): Promise<void> {
    try {
      const res = await fetch(`${DATA_BASE}/manifest.json`);
      this.manifest = (await res.json()) as Manifest;
      this.emit('ready', this.manifest);
      this.emit('view-change', this.view);
      this.emit('groups-change', this.groups);
    } catch (e) {
      this.emit('error', { message: `Could not load icon manifest: ${(e as Error).message}` });
    }
  }

  setMeta(prefix: string): SetMeta | undefined {
    return this.manifest?.sets.find((s) => s.prefix === prefix);
  }

  isLoaded(prefix: string): boolean {
    return this.sets.has(prefix);
  }

  // ---- lazy set loading ------------------------------------------------
  async loadSet(prefix: string): Promise<LoadedSet> {
    const cached = this.sets.get(prefix);
    if (cached) return cached;
    const inflight = this.loading.get(prefix);
    if (inflight) return inflight;

    const meta = this.setMeta(prefix);
    if (!meta) throw new Error(`Unknown set: ${prefix}`);

    this.emit('set-loading', { prefix });
    const p = (async () => {
      const res = await fetch(`${DATA_BASE}/${meta.file}`);
      const json = (await res.json()) as { icons: RawIcon[]; categories: CategoryCount[] };
      const icons: Icon[] = json.icons.map(([name, body, w, h, style, cat, tags]) => ({
        id: `${prefix}:${name}`,
        prefix, name, body, w, h, style,
        cat: cat || 'General',
        tags: tags || [],
      }));
      const loaded: LoadedSet = { meta, icons, categories: json.categories || [] };
      this.sets.set(prefix, loaded);
      for (const ic of icons) this.index.set(ic.id, ic);
      this.loading.delete(prefix);
      this.emit('set-loaded', { prefix });
      return loaded;
    })();
    this.loading.set(prefix, p);
    return p;
  }

  /** Ensure every set is loaded (used by "All" view and global search). */
  async loadAll(): Promise<void> {
    if (!this.manifest) return;
    await Promise.all(this.manifest.sets.map((s) => this.loadSet(s.prefix)));
  }

  getIcon(id: string): Icon | undefined {
    return this.index.get(id);
  }

  // ---- view state ------------------------------------------------------
  patchView(patch: Partial<ViewState>): void {
    this.view = { ...this.view, ...patch };
    saveJSON(VIEW_KEY, this.view);
    this.emit('view-change', this.view);
  }

  setColor(hex: string): void { this.patchView({ color: hex }); }
  setSize(size: SizePreset): void { this.patchView({ size }); }

  // ---- search / filter pipeline ---------------------------------------
  async computeResults(): Promise<{ icons: Icon[]; total: number }> {
    const { activeSet, activeGroup, query, styleFilter, catFilter } = this.view;
    let pool: Icon[] = [];

    if (activeGroup) {
      const g = this.groups.find((x) => x.id === activeGroup);
      if (g) {
        const prefixes = new Set(g.iconIds.map((id) => id.split(':')[0]));
        await Promise.all([...prefixes].map((p) => this.loadSet(p).catch(() => null)));
        pool = g.iconIds.map((id) => this.index.get(id)).filter(Boolean) as Icon[];
      }
    } else if (activeSet === 'all') {
      await this.loadAll();
      for (const s of this.sets.values()) pool.push(...s.icons);
    } else {
      const loaded = await this.loadSet(activeSet);
      pool = loaded.icons;
    }

    const q = query.trim().toLowerCase();
    const tokens = q ? q.split(/\s+/) : [];

    let icons = pool;
    if (catFilter !== 'all') {
      icons = icons.filter((ic) => ic.cat === catFilter);
    }
    if (tokens.length) {
      icons = icons.filter((ic) => {
        // search across name, set, style, category, and tags
        const hay = `${ic.name} ${ic.prefix} ${ic.style} ${ic.cat} ${ic.tags.join(' ')}`.toLowerCase();
        return tokens.every((t) => hay.includes(t));
      });
    }
    if (styleFilter !== 'all') {
      icons = icons.filter((ic) => ic.style === styleFilter);
    }

    const out = { icons, total: icons.length };
    this.emit('results', out);
    return out;
  }

  /** Styles available in the currently active pool (for the style facet). */
  availableStyles(): string[] {
    const { activeSet, activeGroup } = this.view;
    const set = new Set<string>();
    if (activeGroup) {
      const g = this.groups.find((x) => x.id === activeGroup);
      g?.iconIds.forEach((id) => { const ic = this.index.get(id); if (ic) set.add(ic.style); });
    } else if (activeSet === 'all') {
      this.manifest?.sets.forEach((s) => s.styles.forEach((st) => set.add(st)));
    } else {
      this.setMeta(activeSet)?.styles.forEach((st) => set.add(st));
    }
    return [...set].sort();
  }

  /** Categories (with counts) available in the current scope, ordered. */
  availableCategories(): CategoryCount[] {
    const { activeSet, activeGroup } = this.view;
    const order = this.manifest?.categoryOrder ?? [];
    const counts = new Map<string, number>();

    const add = (cat: string) => counts.set(cat, (counts.get(cat) || 0) + 1);

    if (activeGroup) {
      const g = this.groups.find((x) => x.id === activeGroup);
      g?.iconIds.forEach((id) => { const ic = this.index.get(id); if (ic) add(ic.cat); });
    } else if (activeSet === 'all') {
      // aggregate from loaded sets' category lists (fast; no per-icon scan)
      for (const s of this.sets.values()) {
        for (const [cat, n] of s.categories) counts.set(cat, (counts.get(cat) || 0) + n);
      }
    } else {
      const loaded = this.sets.get(activeSet);
      if (loaded) for (const [cat, n] of loaded.categories) counts.set(cat, n);
    }

    const known = order.filter((c) => counts.has(c)).map((c) => [c, counts.get(c)!] as CategoryCount);
    const extra = [...counts.keys()].filter((c) => !order.includes(c)).sort()
      .map((c) => [c, counts.get(c)!] as CategoryCount);
    return [...known, ...extra];
  }

  // ---- multi-selection -------------------------------------------------
  toggleSelect(iconId: string): void {
    if (this.selection.has(iconId)) this.selection.delete(iconId);
    else this.selection.add(iconId);
    this.emit('selection-change', this.selection);
  }

  isSelected(iconId: string): boolean { return this.selection.has(iconId); }

  selectMany(ids: string[]): void {
    for (const id of ids) this.selection.add(id);
    this.emit('selection-change', this.selection);
  }

  clearSelection(): void {
    if (this.selection.size === 0) return;
    this.selection.clear();
    this.emit('selection-change', this.selection);
  }

  selectionCount(): number { return this.selection.size; }

  /** Add every selected icon to a group. Returns how many were newly added. */
  addSelectionToGroup(groupId: string): number {
    let added = 0;
    const g = this.groups.find((x) => x.id === groupId);
    if (!g) return 0;
    const have = new Set(g.iconIds);
    const toAdd: string[] = [];
    for (const id of this.selection) if (!have.has(id)) { toAdd.push(id); added++; }
    if (toAdd.length) {
      this.groups = this.groups.map((x) => (x.id === groupId ? { ...x, iconIds: [...x.iconIds, ...toAdd] } : x));
      this.persistGroups();
    }
    return added;
  }

  // ---- groups CRUD -----------------------------------------------------
  private persistGroups(): void {
    saveJSON(GROUPS_KEY, this.groups);
    this.emit('groups-change', this.groups);
  }

  createGroup(name: string, color = '#f97316'): Group {
    const g: Group = {
      id: `g_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim() || 'Untitled group',
      color, iconIds: [], createdAt: Date.now(),
    };
    this.groups = [...this.groups, g];
    this.persistGroups();
    return g;
  }

  renameGroup(id: string, name: string): void {
    this.groups = this.groups.map((g) => (g.id === id ? { ...g, name: name.trim() || g.name } : g));
    this.persistGroups();
  }

  recolorGroup(id: string, color: string): void {
    this.groups = this.groups.map((g) => (g.id === id ? { ...g, color } : g));
    this.persistGroups();
  }

  deleteGroup(id: string): void {
    this.groups = this.groups.filter((g) => g.id !== id);
    if (this.view.activeGroup === id) this.patchView({ activeGroup: null, activeSet: 'all' });
    this.persistGroups();
  }

  toggleInGroup(groupId: string, iconId: string): boolean {
    let added = false;
    this.groups = this.groups.map((g) => {
      if (g.id !== groupId) return g;
      const has = g.iconIds.includes(iconId);
      added = !has;
      return { ...g, iconIds: has ? g.iconIds.filter((x) => x !== iconId) : [...g.iconIds, iconId] };
    });
    this.persistGroups();
    return added;
  }

  isInGroup(groupId: string, iconId: string): boolean {
    const g = this.groups.find((x) => x.id === groupId);
    return !!g && g.iconIds.includes(iconId);
  }

  groupsContaining(iconId: string): Group[] {
    return this.groups.filter((g) => g.iconIds.includes(iconId));
  }

  exportGroups(): string {
    return JSON.stringify({ version: 1, groups: this.groups }, null, 2);
  }

  importGroups(json: string, mode: 'merge' | 'replace' = 'merge'): number {
    const parsed = JSON.parse(json) as { groups?: Group[] };
    const incoming = Array.isArray(parsed.groups) ? parsed.groups : [];
    if (mode === 'replace') {
      this.groups = incoming;
    } else {
      const byId = new Map(this.groups.map((g) => [g.id, g]));
      for (const g of incoming) byId.set(g.id, g);
      this.groups = [...byId.values()];
    }
    this.persistGroups();
    return incoming.length;
  }
}

// ---- theme helpers (touch the document root only; not engine state) ----
export function setTheme(theme: 'dark' | 'light'): void {
  document.documentElement.setAttribute('data-theme', theme);
  saveStr('icolab.theme', theme);
}
export function getTheme(): 'dark' | 'light' {
  const t = loadStr('icolab.theme');
  return t === 'light' ? 'light' : 'dark';
}
export function setAccent(hex: string): void {
  document.documentElement.style.setProperty('--accent', hex);
  saveStr('icolab.accent', hex);
}

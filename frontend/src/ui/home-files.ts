import { el, patchList, q, setClass, setHidden, setText, setTitle, swapMedia } from './dom';
import { icon } from './icons';

export interface HomeItem {
  key: string;
  name: string;
  kind: string;
  meta: string;
  when: number;
  rank: number;
  glyph: string;
  thumb?: string;
  current?: boolean;
}

export type Tab = 'kits' | 'templates' | 'outputs';
type Sort = 'recent' | 'name';
type View = 'grid' | 'list';

export interface HomeFilesDeps {
  list: (tab: Tab) => HomeItem[];
  open: (tab: Tab, item: HomeItem) => void;
}

const PREFS = 'formpromo.home';

function readPrefs(): { sort: Sort; view: View } {
  const out = { sort: 'recent' as Sort, view: 'grid' as View };
  try {
    const v = JSON.parse(localStorage.getItem(PREFS) ?? '{}') as Partial<typeof out>;
    if (v.sort === 'recent' || v.sort === 'name') out.sort = v.sort;
    if (v.view === 'grid' || v.view === 'list') out.view = v.view;
  } catch {
    return out;
  }
  return out;
}

export function whenText(t: number): string {
  if (!t) return '';
  const ms = t < 1e12 ? t * 1000 : t;
  const s = (Date.now() - ms) / 1000;
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  if (s < 86400 * 7) return `${Math.round(s / 86400)} d ago`;
  return new Date(ms).toLocaleDateString(undefined, { dateStyle: 'medium' });
}

const EMPTY: Record<Tab, string> = {
  kits: 'No kits yet. Create one to start.',
  templates: 'No templates found.',
  outputs: 'Renders and exports appear here once you make a film.',
};

export class HomeFiles {
  readonly root: HTMLElement;
  private readonly items: HTMLElement;
  private readonly empty: HTMLElement;
  private readonly filter: HTMLInputElement;
  private readonly sort: HTMLSelectElement;
  private all: HomeItem[] = [];
  private prefs = readPrefs();

  constructor(private readonly d: HomeFilesDeps, private readonly o: { tab: Tab; limit?: number; compact?: boolean; extra?: string; ready?: () => boolean; onCount?: (n: number) => void }) {
    this.root = el(`<div class="cv-hf${o.compact ? ' is-compact' : ''}" data-tab="${o.tab}">
      <div class="cv-hf-bar">
        <label class="cv-hf-filter">${icon('search', 14)}<input class="cv-hf-input" type="text" placeholder="Filter" aria-label="Filter" spellcheck="false"></label>
        <label class="cv-hf-sortbox"><span>Sort</span><select class="cv-hf-sort" aria-label="Sort"><option value="recent">Most recent</option><option value="name">Name</option></select></label>
        <div class="cv-hf-views"><button class="cv-hf-view" type="button" data-view="grid" aria-label="Grid" title="Grid">${icon('viewGrid', 16)}</button><button class="cv-hf-view" type="button" data-view="list" aria-label="List" title="List">${icon('viewList', 16)}</button></div>
      </div>
      <div class="cv-hf-items"></div>
      <div class="cv-hf-empty" hidden></div>
    </div>`);
    this.items = q(this.root, '.cv-hf-items');
    if (o.extra) this.items.appendChild(el(o.extra));
    this.empty = q(this.root, '.cv-hf-empty');
    this.filter = q<HTMLInputElement>(this.root, '.cv-hf-input');
    this.sort = q<HTMLSelectElement>(this.root, '.cv-hf-sort');
    this.sort.value = this.prefs.sort;
    this.filter.addEventListener('input', () => this.render());
    this.sort.addEventListener('change', () => {
      this.prefs.sort = this.sort.value as Sort;
      this.save();
      this.render();
    });
    this.root.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      const view = t.closest<HTMLElement>('[data-view]')?.dataset.view;
      if (view === 'grid' || view === 'list') {
        this.prefs.view = view;
        this.save();
        this.render();
        return;
      }
      const key = t.closest<HTMLElement>('.cv-hf-item')?.dataset.key;
      const item = key === undefined ? undefined : this.all.find((i) => i.key === key);
      if (item) this.d.open(this.o.tab, item);
    });
  }

  private save(): void {
    try {
      localStorage.setItem(PREFS, JSON.stringify(this.prefs));
    } catch {
      return;
    }
  }

  refresh(): void {
    this.all = this.d.list(this.o.tab);
    this.o.onCount?.(this.all.length);
    this.render();
  }

  private render(): void {
    setClass(this.root, 'is-list', !this.o.compact && this.prefs.view === 'list');
    for (const b of Array.from(this.root.querySelectorAll<HTMLElement>('.cv-hf-view'))) setClass(b, 'is-active', b.dataset.view === this.prefs.view);
    if (this.o.ready && !this.o.ready()) {
      patchList(this.items, Array.from({ length: this.o.compact ? 4 : 8 }, (_, i) => i), {
        key: (i) => `__skeleton${i}`,
        create: () => el('<div class="cv-hf-item is-skeleton" aria-hidden="true"><span class="cv-hf-open"><span class="cv-hf-thumb"></span><span class="cv-hf-name">&nbsp;</span><span class="cv-hf-meta">&nbsp;</span></span></div>'),
        update: () => undefined,
      });
      setHidden(this.empty, true);
      return;
    }
    const needle = this.filter.value.trim().toLowerCase();
    let shown = this.all.filter((i) => !needle || `${i.name} ${i.kind}`.toLowerCase().includes(needle));
    if (this.prefs.sort === 'name' && !this.o.compact) shown = [...shown].sort((a, b) => a.name.localeCompare(b.name));
    else shown = [...shown].sort((a, b) => b.rank - a.rank || a.name.localeCompare(b.name));
    if (this.o.limit) shown = shown.slice(0, this.o.limit);
    patchList(this.items, shown, {
      key: (i) => i.key,
      create: (i) => el(`<div class="cv-hf-item"><button class="cv-hf-open" type="button"><span class="cv-hf-thumb"><span class="cv-hf-glyph">${icon(i.glyph, 22)}</span><img class="cv-hf-img" alt="" decoding="async" hidden></span><span class="cv-hf-name"></span><span class="cv-hf-kind"></span><span class="cv-hf-meta"></span><span class="cv-hf-when"></span></button></div>`),
      update: (n, i) => this.update(n, i),
    });
    const text = this.o.extra ? '' : this.all.length === 0 ? EMPTY[this.o.tab] : shown.length === 0 ? 'Nothing matches the filter.' : '';
    setText(this.empty, text);
    setHidden(this.empty, text === '');
  }

  private update(n: HTMLElement, i: HomeItem): void {
    setText(q(n, '.cv-hf-name'), i.name);
    setTitle(q(n, '.cv-hf-open'), i.kind ? `${i.name}, ${i.kind}` : i.name);
    setText(q(n, '.cv-hf-kind'), i.kind);
    setText(q(n, '.cv-hf-meta'), i.meta);
    setText(q(n, '.cv-hf-when'), whenText(i.when));
    setClass(n, 'is-current', !!i.current);
    const img = q<HTMLImageElement>(n, '.cv-hf-img');
    const want = i.thumb ?? '';
    if (!want) {
      setHidden(img, true);
      return;
    }
    if (img.getAttribute('src') === want) return;
    void swapMedia(img, want).then(() => setHidden(img, false), () => setHidden(img, true));
  }
}

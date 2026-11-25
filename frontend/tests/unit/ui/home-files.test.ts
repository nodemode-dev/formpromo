import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HomeFiles, whenText, type HomeItem, type Tab } from '@src/ui/home-files';

const NOW = new Date('2026-06-15T12:00:00Z').getTime();

function item(over: Partial<HomeItem> & { key: string }): HomeItem {
  return { name: over.key, kind: 'Kit', meta: '', when: 0, rank: 0, glyph: 'kits', ...over };
}

function make(items: HomeItem[], o: Partial<ConstructorParameters<typeof HomeFiles>[1]> = {}) {
  const open = vi.fn();
  const list = vi.fn((_tab: Tab) => items);
  const hf = new HomeFiles({ list, open }, { tab: 'kits', ...o });
  document.body.appendChild(hf.root);
  hf.refresh();
  const names = (): string[] => Array.from(hf.root.querySelectorAll('.cv-hf-item .cv-hf-name')).map((n) => n.textContent ?? '');
  return { hf, open, list, names };
}

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

afterEach(() => {
  vi.useRealTimers();
});

describe('whenText', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  it('is empty for zero', () => {
    expect(whenText(0)).toBe('');
  });

  it('says just now under a minute', () => {
    expect(whenText(NOW - 30_000)).toBe('Just now');
    expect(whenText(NOW)).toBe('Just now');
  });

  it('counts minutes, hours and days with rounding', () => {
    expect(whenText(NOW - 5 * 60_000)).toBe('5 min ago');
    expect(whenText(NOW - 90 * 60_000)).toBe('2 h ago');
    expect(whenText(NOW - 3 * 3600_000)).toBe('3 h ago');
    expect(whenText(NOW - 2 * 86400_000)).toBe('2 d ago');
  });

  it('switches unit at the boundaries', () => {
    expect(whenText(NOW - 60_000)).toBe('1 min ago');
    expect(whenText(NOW - 3600_000)).toBe('1 h ago');
    expect(whenText(NOW - 86400_000)).toBe('1 d ago');
  });

  it('reads a value below 1e12 as seconds', () => {
    expect(whenText((NOW - 5 * 60_000) / 1000)).toBe('5 min ago');
  });

  it('shows a date once a week old', () => {
    const out = whenText(NOW - 10 * 86400_000);
    expect(out).not.toMatch(/ago|Just now/);
    expect(out).toMatch(/2026/);
  });

  it('shows just now for a time in the future', () => {
    expect(whenText(NOW + 5 * 60_000)).toBe('Just now');
  });
});

describe('HomeFiles listing', () => {
  it('shows items by rank high to low then by name', () => {
    const { names } = make([item({ key: 'b', name: 'Beta', rank: 1 }), item({ key: 'a', name: 'Alpha', rank: 1 }), item({ key: 'c', name: 'Gamma', rank: 5 })]);
    expect(names()).toEqual(['Gamma', 'Alpha', 'Beta']);
  });

  it('asks for the list of its own tab on refresh', () => {
    const { list } = make([], { tab: 'templates' });
    expect(list).toHaveBeenCalledWith('templates');
  });

  it('reports the count of all items, not only the shown ones', () => {
    const onCount = vi.fn();
    make([item({ key: 'a' }), item({ key: 'b' }), item({ key: 'c' })], { limit: 2, onCount });
    expect(onCount).toHaveBeenCalledWith(3);
  });

  it('cuts the list to the limit after sorting', () => {
    const { names } = make([item({ key: 'a', rank: 1 }), item({ key: 'b', rank: 3 }), item({ key: 'c', rank: 2 })], { limit: 2 });
    expect(names()).toEqual(['b', 'c']);
  });

  it('fills name, kind, meta and the current mark', () => {
    const { hf } = make([item({ key: 'k', name: 'Launch', kind: 'Phone', meta: '3 assets', current: true })]);
    const row = hf.root.querySelector('.cv-hf-item') as HTMLElement;
    expect(row.querySelector('.cv-hf-kind')?.textContent).toBe('Phone');
    expect(row.querySelector('.cv-hf-meta')?.textContent).toBe('3 assets');
    expect(row.classList.contains('is-current')).toBe(true);
    expect((row.querySelector('.cv-hf-open') as HTMLElement).title).toBe('Launch, Phone');
  });

  it('titles an item with no kind by its name alone', () => {
    const { hf } = make([item({ key: 'k', name: 'Solo', kind: '' })]);
    expect((hf.root.querySelector('.cv-hf-open') as HTMLElement).title).toBe('Solo');
  });

  it('escapes names so markup is never parsed', () => {
    const { hf } = make([item({ key: 'k', name: '<img src=x onerror=alert(1)>' })]);
    expect(hf.root.querySelectorAll('.cv-hf-item img')).toHaveLength(1);
    expect(hf.root.querySelector('.cv-hf-item img')?.className).toBe('cv-hf-img');
    expect(hf.root.querySelector('.cv-hf-name')?.textContent).toBe('<img src=x onerror=alert(1)>');
  });

  it('keeps a node across refreshes and updates its text', () => {
    const rows = [item({ key: 'k', name: 'One' })];
    const { hf } = make(rows);
    const node = hf.root.querySelector('.cv-hf-item');
    rows[0] = item({ key: 'k', name: 'Two' });
    hf.refresh();
    expect(hf.root.querySelector('.cv-hf-item')).toBe(node);
    expect(node?.querySelector('.cv-hf-name')?.textContent).toBe('Two');
  });
});

describe('HomeFiles filter and sort', () => {
  function type(hf: HomeFiles, text: string): void {
    const input = hf.root.querySelector('.cv-hf-input') as HTMLInputElement;
    input.value = text;
    input.dispatchEvent(new Event('input'));
  }

  const rows = (): HomeItem[] => [
    item({ key: 'a', name: 'Zeta', kind: 'Built in', rank: 3 }),
    item({ key: 'b', name: 'alpha', kind: 'Yours', rank: 2 }),
    item({ key: 'c', name: 'Mid', kind: 'Yours', rank: 1 }),
  ];

  it('filters by name or kind, ignoring case and surrounding space', () => {
    const { hf, names } = make(rows());
    type(hf, '  ZET ');
    expect(names()).toEqual(['Zeta']);
    type(hf, 'yours');
    expect(names()).toEqual(['alpha', 'Mid']);
  });

  it('says nothing matches when the filter removes everything but items exist', () => {
    const { hf } = make(rows());
    type(hf, 'qqq');
    const empty = hf.root.querySelector('.cv-hf-empty') as HTMLElement;
    expect(empty.hidden).toBe(false);
    expect(empty.textContent).toBe('Nothing matches the filter.');
  });

  it('shows the empty text of its tab when there are no items at all', () => {
    const texts = (['kits', 'templates', 'outputs'] as Tab[]).map((tab) => {
      const { hf } = make([], { tab });
      return (hf.root.querySelector('.cv-hf-empty') as HTMLElement).textContent;
    });
    expect(new Set(texts).size).toBe(3);
    expect(texts.every((t) => !!t)).toBe(true);
  });

  it('hides the empty note when items show', () => {
    const { hf } = make(rows());
    expect((hf.root.querySelector('.cv-hf-empty') as HTMLElement).hidden).toBe(true);
  });

  it('sorts by name when chosen, ignoring rank, and saves the choice', () => {
    const { hf, names } = make(rows());
    const sel = hf.root.querySelector('.cv-hf-sort') as HTMLSelectElement;
    sel.value = 'name';
    sel.dispatchEvent(new Event('change'));
    expect(names()).toEqual(['alpha', 'Mid', 'Zeta']);
    expect(JSON.parse(localStorage.getItem('formpromo.home') ?? '{}').sort).toBe('name');
  });

  it('ignores the name sort in compact mode', () => {
    localStorage.setItem('formpromo.home', JSON.stringify({ sort: 'name' }));
    const { names } = make(rows(), { compact: true });
    expect(names()).toEqual(['Zeta', 'alpha', 'Mid']);
  });

  it('starts from the saved sort and view', () => {
    localStorage.setItem('formpromo.home', JSON.stringify({ sort: 'name', view: 'list' }));
    const { hf, names } = make(rows());
    expect(names()).toEqual(['alpha', 'Mid', 'Zeta']);
    expect(hf.root.classList.contains('is-list')).toBe(true);
  });

  it('falls back to defaults for bad saved preferences', () => {
    localStorage.setItem('formpromo.home', JSON.stringify({ sort: 'size', view: 'tiles' }));
    const { hf, names } = make(rows());
    expect(names()).toEqual(['Zeta', 'alpha', 'Mid']);
    expect(hf.root.classList.contains('is-list')).toBe(false);
  });

  it('falls back to defaults for unparseable saved preferences', () => {
    localStorage.setItem('formpromo.home', '{not json');
    const { hf } = make(rows());
    expect(hf.root.classList.contains('is-list')).toBe(false);
  });

  it('switches to the list view and back, marking the active view button', () => {
    const { hf } = make(rows());
    const btn = (v: string): HTMLElement => hf.root.querySelector(`[data-view="${v}"]`) as HTMLElement;
    btn('list').click();
    expect(hf.root.classList.contains('is-list')).toBe(true);
    expect(btn('list').classList.contains('is-active')).toBe(true);
    expect(btn('grid').classList.contains('is-active')).toBe(false);
    expect(JSON.parse(localStorage.getItem('formpromo.home') ?? '{}').view).toBe('list');
    btn('grid').click();
    expect(hf.root.classList.contains('is-list')).toBe(false);
  });

  it('keeps the grid in compact mode even when list is chosen', () => {
    const { hf } = make(rows(), { compact: true });
    (hf.root.querySelector('[data-view="list"]') as HTMLElement).click();
    expect(hf.root.classList.contains('is-list')).toBe(false);
  });
});

describe('HomeFiles actions', () => {
  it('opens the clicked item with its tab', () => {
    const { hf, open } = make([item({ key: 'a', name: 'A' }), item({ key: 'b', name: 'B' })], { tab: 'templates' });
    (hf.root.querySelectorAll('.cv-hf-item')[1].querySelector('.cv-hf-open') as HTMLElement).click();
    expect(open).toHaveBeenCalledTimes(1);
    expect(open.mock.calls[0][0]).toBe('templates');
    expect((open.mock.calls[0][1] as HomeItem).key).toBe('b');
  });

  it('does not open anything when the click is outside an item', () => {
    const { hf, open } = make([item({ key: 'a' })]);
    (hf.root.querySelector('.cv-hf-bar') as HTMLElement).click();
    expect(open).not.toHaveBeenCalled();
  });

  it('shows skeleton rows while not ready and the empty note stays hidden', () => {
    const { hf } = make([item({ key: 'a' })], { ready: () => false });
    expect(hf.root.querySelectorAll('.cv-hf-item.is-skeleton')).toHaveLength(8);
    expect((hf.root.querySelector('.cv-hf-empty') as HTMLElement).hidden).toBe(true);
  });

  it('shows fewer skeleton rows in compact mode and swaps them for items once ready', () => {
    let ready = false;
    const { hf, names } = make([item({ key: 'a', name: 'Real' })], { compact: true, ready: () => ready });
    expect(hf.root.querySelectorAll('.is-skeleton')).toHaveLength(4);
    ready = true;
    hf.refresh();
    expect(hf.root.querySelectorAll('.is-skeleton')).toHaveLength(0);
    expect(names()).toEqual(['Real']);
  });

  it('keeps the extra node and hides the empty note when extra is given', () => {
    const { hf } = make([], { extra: '<button class="cv-hf-extra" type="button">New</button>' });
    expect(hf.root.querySelector('.cv-hf-extra')).not.toBeNull();
    expect((hf.root.querySelector('.cv-hf-empty') as HTMLElement).hidden).toBe(true);
  });

  it('shows no image until a thumbnail is set', () => {
    const { hf } = make([item({ key: 'a' })]);
    expect((hf.root.querySelector('.cv-hf-img') as HTMLElement).hidden).toBe(true);
  });
});

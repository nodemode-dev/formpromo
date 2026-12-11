import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Emitter } from '@src/engine/events';

const h = vi.hoisted(() => ({ toast: vi.fn() }));
vi.mock('@src/ui/toast', () => ({ toast: h.toast }));

interface KitRowIn {
  id: string;
  name: string;
  product: string;
  assets: number;
  claims: number;
  updated?: number;
  cover?: string | null;
}

interface Over {
  kits?: KitRowIn[];
  kitId?: string | null;
  kit?: unknown;
  kitCheck?: { errors: string[]; notes: string[] } | null;
  templates?: unknown[];
  templateId?: string | null;
  template?: unknown;
  templateDraft?: unknown;
  dirty?: boolean;
  selection?: { cut?: string; aspect?: string; track?: string };
  jobs?: Record<string, unknown>;
  boot?: unknown;
  recent?: string[];
  auto?: boolean;
}

function fake(o: Over = {}) {
  const state: Record<string, unknown> = {
    kits: o.kits ?? [],
    kitId: o.kitId ?? null,
    kit: o.kit ?? null,
    kitCheck: o.kitCheck ?? null,
    templates: o.templates ?? [],
    templateId: o.templateId ?? null,
    template: o.template ?? null,
    templateDraft: o.templateDraft ?? null,
    dirty: o.dirty ?? false,
    selection: { cut: '', aspect: '', track: '', ...o.selection },
    jobs: o.jobs ?? {},
    boot: o.boot === undefined ? {} : o.boot,
  };
  const events = new Emitter<Record<string, unknown>>();
  const store = { state, events, selectKit: vi.fn(async () => undefined), selectTemplate: vi.fn(async () => undefined) };
  const prefs = { value: { recentKits: o.recent ?? [], autoShowHome: o.auto ?? true } };
  const deps = { ctx: { store, prefs }, go: vi.fn(), newKit: vi.fn(), importTemplate: vi.fn(), help: vi.fn(), settings: vi.fn() };
  return { state, store, prefs, deps, emit: (ev: string): void => events.emit(ev, undefined) };
}

async function mount(o: Over = {}) {
  vi.resetModules();
  Object.defineProperty(navigator, 'platform', { value: 'Win32', configurable: true });
  const { HomeScreen } = await import('@src/ui/home');
  const f = fake(o);
  const host = document.createElement('div');
  document.body.appendChild(host);
  const screen = new HomeScreen(host, f.deps as never);
  const $ = (sel: string): HTMLElement => screen.root.querySelector(sel) as HTMLElement;
  const all = (sel: string): HTMLElement[] => Array.from(screen.root.querySelectorAll<HTMLElement>(sel));
  return { screen, ...f, $, all };
}

async function shown(o: Over = {}) {
  const m = await mount(o);
  m.screen.show();
  return m;
}

const kitRow = (id: string, over: Partial<KitRowIn> = {}): KitRowIn => ({ id, name: id.toUpperCase(), product: 'App', assets: 2, claims: 3, updated: 0, ...over });
const tplRow = (id: string, over: Record<string, unknown> = {}) => ({ id, name: id, origin: 'builtin', version: '1', cuts: ['30s'], aspects: ['16:9'], hosts: ['preview'], ...over });

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '<div id="overlay-root"></div>';
  h.toast.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('when the home screen shows', () => {
  it('shows itself at start when no kit is open and auto show is on', async () => {
    const { screen } = await mount();
    expect(screen.isShown).toBe(true);
  });

  it('stays hidden at start when auto show is off', async () => {
    const { screen } = await mount({ auto: false });
    expect(screen.isShown).toBe(false);
  });

  it('stays hidden at start when a kit is already open', async () => {
    const { screen } = await mount({ kitId: 'k', kits: [kitRow('k')] });
    expect(screen.isShown).toBe(false);
  });

  it('is brought back by show and put away by dismiss', async () => {
    const { screen } = await mount({ auto: false });
    screen.show();
    expect(screen.isShown).toBe(true);
    screen.dismiss();
    expect(screen.isShown).toBe(false);
  });

  it('does not come back by itself once a kit has been open', async () => {
    const { screen, state, emit } = await mount();
    state.kitId = 'k';
    state.kits = [kitRow('k')];
    emit('kit');
    expect(screen.isShown).toBe(false);
    state.kitId = null;
    emit('kit');
    expect(screen.isShown).toBe(false);
  });

  it('drops a forced show when a kit then opens', async () => {
    const { screen, state, emit } = await mount({ auto: false });
    screen.show();
    state.kitId = 'k';
    state.kits = [kitRow('k')];
    emit('kit');
    expect(screen.isShown).toBe(false);
  });

  it('keeps a forced show while the kit stays open', async () => {
    const { screen, state, emit } = await mount({ kitId: 'k', kits: [kitRow('k')] });
    screen.show();
    emit('jobs');
    expect(screen.isShown).toBe(true);
    expect(state.kitId).toBe('k');
  });

  it('shows the open kit name in the back entry only while a kit is open', async () => {
    const { $, state, emit, screen } = await mount({ kitId: 'k', kits: [kitRow('k', { name: 'Acme' })] });
    expect($('[data-back-group]').hidden).toBe(false);
    expect($('.cv-home-open-name').textContent).toBe('Acme');
    state.kitId = null;
    emit('kit');
    expect($('[data-back-group]').hidden).toBe(true);
    expect(screen.isShown).toBe(false);
  });

  it('falls back to the kit id when the kit has no name', async () => {
    const { $ } = await mount({ kitId: 'raw-id', kits: [kitRow('raw-id', { name: '' })] });
    expect($('.cv-home-open-name').textContent).toBe('raw-id');
  });

  it('closes on Escape only when a kit is open and nothing else handled the key', async () => {
    const none = await mount();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    expect(none.screen.isShown).toBe(true);

    const open = await mount({ kitId: 'k', kits: [kitRow('k')] });
    open.screen.show();
    const taken = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    taken.preventDefault();
    document.dispatchEvent(taken);
    expect(open.screen.isShown).toBe(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    expect(open.screen.isShown).toBe(false);
  });

  it('does not close on Escape while a dialog is open', async () => {
    const { screen } = await mount({ kitId: 'k', kits: [kitRow('k')] });
    const { overlayLayer } = await import('@src/ui/dialogs');
    screen.show();
    const layer = overlayLayer();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    expect(screen.isShown).toBe(true);
    layer.release();
  });
});

describe('pages and navigation', () => {
  it('shows only the chosen page and marks its nav item', async () => {
    const { screen, all } = await mount();
    screen.show('templates');
    const visible = all('.cv-home-page').filter((p) => !p.hidden).map((p) => p.dataset.page);
    expect(visible).toEqual(['templates']);
    const active = all('.cv-home-nav .cv-home-nav-item.is-active').map((n) => n.dataset.v);
    expect(active).toEqual(['templates']);
  });

  it('starts on the start page', async () => {
    const { all } = await mount();
    expect(all('.cv-home-page').filter((p) => !p.hidden).map((p) => p.dataset.page)).toEqual(['start']);
  });

  it('moves between pages from the nav buttons', async () => {
    const { all, $ } = await mount();
    ($('.cv-home-nav [data-v="outputs"]')).click();
    expect(all('.cv-home-page').filter((p) => !p.hidden).map((p) => p.dataset.page)).toEqual(['outputs']);
  });

  it('goes to a page in the app and puts the home screen away', async () => {
    const { screen, $, deps } = await mount();
    $('.cv-home-nav [data-go="style"]').click();
    expect(deps.go).toHaveBeenCalledWith('style');
    expect(screen.isShown).toBe(false);
  });

  it('numbers the go to entries with their Alt shortcut in order', async () => {
    const { all } = await mount();
    const keys = all('.cv-home-nav [data-go] .cv-home-nav-key').map((k) => k.textContent);
    expect(keys[0]).toBe('Alt+1');
    expect(keys).toHaveLength(8);
    expect(keys[7]).toBe('Alt+8');
  });

  it('routes the create and settings buttons to the host', async () => {
    const { $, deps } = await mount();
    $('.cv-home-nav [data-cmd="new-kit"]').click();
    $('.cv-home-nav [data-cmd="import-template"]').click();
    $('.cv-home-nav [data-cmd="settings"]').click();
    $('.cv-home-nav [data-cmd="help"]').click();
    expect(deps.newKit).toHaveBeenCalledTimes(1);
    expect(deps.importTemplate).toHaveBeenCalledTimes(1);
    expect(deps.settings).toHaveBeenCalledTimes(1);
    expect(deps.help).toHaveBeenCalledTimes(1);
  });

  it('opens the agents page from the agent button', async () => {
    const { $, deps, screen } = await mount();
    $('.cv-home-nav [data-cmd="agent"]').click();
    expect(deps.go).toHaveBeenCalledWith('agents');
    expect(screen.isShown).toBe(false);
  });

  it('names every supported agent program on the agent button', async () => {
    const { $ } = await mount();
    const text = $('.cv-home-nav [data-cmd="agent"]').textContent ?? '';
    for (const name of ['Claude Code', 'Codex', 'Cursor', 'Antigravity', 'Grok']) expect(text).toContain(name);
  });

  it('tells where the data stays from the local only button', async () => {
    const { $ } = await mount();
    $('.cv-home-nav [data-cmd="local"]').click();
    expect(h.toast).toHaveBeenCalledTimes(1);
  });

  it('sends a size tile to the templates page with its aspect', async () => {
    const { $, deps } = await mount();
    const seen: string[] = [];
    document.addEventListener('formpromo:template-aspect', (e) => seen.push((e as CustomEvent<string>).detail));
    $('[data-aspect="9:16"]').click();
    expect(deps.go).toHaveBeenCalledWith('templates');
    expect(seen).toEqual(['9:16']);
  });

  it('asks for all aspects from the new from a template button', async () => {
    const { $, deps } = await mount();
    const seen: string[] = [];
    document.addEventListener('formpromo:template-aspect', (e) => seen.push((e as CustomEvent<string>).detail));
    $('.cv-home-nav [data-cmd="from-template"]').click();
    expect(deps.go).toHaveBeenCalledWith('templates');
    expect(seen).toEqual(['']);
  });

  it('labels the tall phone tile 9:19 and keeps its real aspect', async () => {
    const { all } = await mount();
    const tile = all('[data-aspect]').find((t) => t.dataset.aspect === '886:1920') as HTMLElement;
    expect(tile.querySelector('.cv-home-size-name')?.textContent).toContain('9:19');
    expect(tile.querySelector('.cv-home-size-meta')?.textContent).toContain('886');
  });
});

describe('lists', () => {
  const names = (all: (s: string) => HTMLElement[], slot: string): string[] => all(`[data-slot="${slot}"] .cv-hf-item .cv-hf-name`).map((n) => n.textContent ?? '');

  it('puts recently opened kits first in that order, then the rest by last update', async () => {
    const kits = [kitRow('a', { updated: 5 }), kitRow('b', { updated: 9 }), kitRow('c', { updated: 1 }), kitRow('d', { updated: 7 })];
    const { all } = await mount({ kits, recent: ['c', 'a'] });
    expect(names(all, 'kits')).toEqual(['C', 'A', 'B', 'D']);
  });

  it('shows a kit with its product, counts and the open mark', async () => {
    const { all } = await shown({ kits: [kitRow('a', { assets: 1, claims: 1, product: 'Phone' }), kitRow('b', { assets: 0, claims: 2, product: '' })], kitId: 'a' });
    const rows = all('[data-slot="kits"] .cv-hf-item');
    const a = rows.find((r) => r.querySelector('.cv-hf-name')?.textContent === 'A') as HTMLElement;
    const b = rows.find((r) => r.querySelector('.cv-hf-name')?.textContent === 'B') as HTMLElement;
    expect(a.querySelector('.cv-hf-kind')?.textContent).toBe('Phone');
    expect(a.querySelector('.cv-hf-meta')?.textContent).toBe('1 asset, 1 claim');
    expect(a.classList.contains('is-current')).toBe(true);
    expect(b.querySelector('.cv-hf-kind')?.textContent).toBe('Kit');
    expect(b.querySelector('.cv-hf-meta')?.textContent).toBe('0 assets, 2 claims');
  });

  it('opens a kit from the list and selects it', async () => {
    const { all, deps, store } = await mount({ kits: [kitRow('a')] });
    (all('[data-slot="kits"] .cv-hf-open')[0]).click();
    expect(deps.go).toHaveBeenCalledWith('kits');
    expect(store.selectKit).toHaveBeenCalledWith('a');
  });

  it('shows templates as built in or yours with cuts and aspects, current first', async () => {
    const templates = [tplRow('x', { name: 'Other', cuts: ['15s', '30s'], aspects: ['9:16', '886:1920'] }), tplRow('y', { name: 'Mine', origin: 'user' }), tplRow('z', { name: 'Active' })];
    const { all } = await mount({ templates, templateId: 'z' });
    expect(names(all, 'templates')).toEqual(['Active', 'Mine', 'Other']);
    const rows = all('[data-slot="templates"] .cv-hf-item');
    const other = rows.find((r) => r.querySelector('.cv-hf-name')?.textContent === 'Other') as HTMLElement;
    expect(other.querySelector('.cv-hf-kind')?.textContent).toBe('Built in');
    expect(other.querySelector('.cv-hf-meta')?.textContent).toBe('15s, 30s · 9:16 9:19');
    const mine = rows.find((r) => r.querySelector('.cv-hf-name')?.textContent === 'Mine') as HTMLElement;
    expect(mine.querySelector('.cv-hf-kind')?.textContent).toBe('Yours');
  });

  it('opens a template into the preview when a kit is open, else the templates page', async () => {
    const withKit = await shown({ templates: [tplRow('x')], kits: [kitRow('k')], kitId: 'k' });
    withKit.all('[data-slot="templates"] .cv-hf-open')[0].click();
    expect(withKit.deps.go).toHaveBeenCalledWith('preview');
    expect(withKit.store.selectTemplate).toHaveBeenCalledWith('x');
    const without = await mount({ templates: [tplRow('x')] });
    without.all('[data-slot="templates"] .cv-hf-open')[0].click();
    expect(without.deps.go).toHaveBeenCalledWith('templates');
  });

  it('lists only finished films and projects as outputs, newest first, named by file', async () => {
    const job = (id: string, kind: string, state: string, ended: number, file?: string) => ({ id, kind, state, ended, params: { template: 'launch', cut: '30s', kit: 'acme' }, result: file ? { file } : null });
    const jobs = {
      a: job('a', 'film', 'done', 100, '/out/dir/first.mp4'),
      b: job('b', 'film', 'done', 300, 'C:\\out\\second.mp4'),
      c: job('c', 'film', 'running', 400),
      d: job('d', 'preview', 'done', 500, '/out/p.mp4'),
      e: job('e', 'encode', 'done', 200),
    };
    const { all } = await mount({ jobs });
    expect(names(all, 'outputs')).toEqual(['second.mp4', 'FormEncoder', 'first.mp4']);
    const first = all('[data-slot="outputs"] .cv-hf-item')[0];
    expect(first.querySelector('.cv-hf-meta')?.textContent).toBe('launch · 30s · acme');
  });

  it('counts each list in the nav', async () => {
    const { all } = await mount({ kits: [kitRow('a'), kitRow('b')], templates: [tplRow('x')] });
    const count = (v: string): string => (all(`.cv-home-nav [data-v="${v}"] .cv-home-count`)[0]).textContent ?? '';
    expect(count('kits')).toBe('2');
    expect(count('templates')).toBe('1');
    expect(count('outputs')).toBe('0');
  });

  it('shows placeholders until the engine has booted', async () => {
    const { all, state, emit } = await mount({ boot: null, kits: [kitRow('a')] });
    expect(all('[data-slot="kits"] .is-skeleton').length).toBeGreaterThan(0);
    state.boot = {};
    emit('boot');
    expect(all('[data-slot="kits"] .is-skeleton')).toHaveLength(0);
    expect(names(all, 'kits')).toEqual(['A']);
  });

  it('limits the start page shelves to 12 items', async () => {
    const kits = Array.from({ length: 15 }, (_, i) => kitRow(`k${String(i).padStart(2, '0')}`, { updated: i + 1 }));
    const { all } = await mount({ kits });
    expect(all('[data-slot="start-kits"] .cv-hf-item:not(.cv-hf-extra)').filter((n) => n.classList.contains('cv-hf-item'))).toHaveLength(12);
    expect(all('[data-slot="kits"] .cv-hf-item')).toHaveLength(15);
  });
});

describe('kit card', () => {
  const next = (all: (s: string) => HTMLElement[]): string => all('[data-card="kit"] .cv-home-next')[0].textContent ?? '';
  const label = (all: (s: string) => HTMLElement[]): string => all('[data-card="kit"] [data-cmd="kit-next"]')[0].textContent ?? '';
  const tone = (all: (s: string) => HTMLElement[]): string => all('[data-card="kit"] .cv-home-tone')[0].textContent ?? '';
  const stat = (all: (s: string) => HTMLElement[], k: string): string => all(`[data-card="kit"] [data-stat="${k}"] b`)[0].textContent ?? '';

  const openKit = (over: Over = {}): Over => ({
    kits: [kitRow('k', { name: 'Acme' })],
    kitId: 'k',
    kit: { assets: [{}, {}], music: [], info: { claims: [{}] } },
    kitCheck: { errors: [], notes: [] },
    templateId: 't',
    ...over,
  });

  it('offers a new kit when there are none', async () => {
    const { all, deps } = await shown();
    expect(label(all)).toBe('New kit...');
    expect(all('[data-card="kit"] .cv-home-eyebrow')[0].textContent).toBe('No kit yet');
    all('[data-card="kit"] [data-cmd="kit-next"]')[0].click();
    expect(deps.newKit).toHaveBeenCalledTimes(1);
  });

  it('offers to open the last kit when none is open and selects it before leaving', async () => {
    const { all, deps, store, screen } = await shown({ kits: [kitRow('old', { updated: 1 }), kitRow('new', { updated: 9 })] });
    expect(label(all)).toBe('Open kit');
    expect(tone(all)).toBe('Not open');
    all('[data-card="kit"] [data-cmd="kit-next"]')[0].click();
    expect(store.selectKit).toHaveBeenCalledWith('new');
    expect(deps.go).toHaveBeenCalledWith('kits');
    expect(screen.isShown).toBe(false);
  });

  it('says it is checking while the kit check is not in', async () => {
    const { all } = await shown(openKit({ kitCheck: null }));
    expect(label(all)).toBe('Open in Kits');
    expect(tone(all)).toBe('Checking');
    expect(stat(all, 'errors')).toBe('-');
    expect(stat(all, 'notes')).toBe('-');
  });

  it('sends a problem to the page that fixes it', async () => {
    const claim = await shown(openKit({ kitCheck: { errors: ['claim c1 has no source'], notes: [] } }));
    expect(next(claim.all)).toContain('Fix 1 problem first');
    expect(next(claim.all)).toContain('claim c1 has no source');
    expect(tone(claim.all)).toBe('1 problem');
    claim.all('[data-card="kit"] [data-cmd="kit-next"]')[0].click();
    expect(claim.deps.go).toHaveBeenCalledWith('info');

    const style = await shown(openKit({ kitCheck: { errors: ['style palette is empty', 'x'], notes: [] } }));
    expect(tone(style.all)).toBe('2 problems');
    style.all('[data-card="kit"] [data-cmd="kit-next"]')[0].click();
    expect(style.deps.go).toHaveBeenCalledWith('style');

    const other = await shown(openKit({ kitCheck: { errors: ['asset a.png is missing'], notes: [] } }));
    other.all('[data-card="kit"] [data-cmd="kit-next"]')[0].click();
    expect(other.deps.go).toHaveBeenCalledWith('kits');
  });

  it('puts every problem in the hover title and the count in the stat', async () => {
    const { all } = await shown(openKit({ kitCheck: { errors: ['one', 'two'], notes: [] } }));
    expect(all('[data-card="kit"] .cv-home-next')[0].title).toBe('one\ntwo');
    expect(stat(all, 'errors')).toBe('2');
    expect(all('[data-card="kit"] [data-stat="errors"]')[0].getAttribute('data-tone')).toBe('error');
  });

  it('asks for media when the open kit has none', async () => {
    const { all } = await shown(openKit({ kit: { assets: [], music: [], info: { claims: [{}] } } }));
    expect(label(all)).toBe('Add media');
    expect(all('[data-card="kit"] [data-stat="assets"]')[0].getAttribute('data-tone')).toBe('warn');
  });

  it('asks for claims when the open kit has none', async () => {
    const { all, deps } = await shown(openKit({ kit: { assets: [{}], music: [], info: { claims: [] } } }));
    expect(label(all)).toBe('Add claims');
    all('[data-card="kit"] [data-cmd="kit-next"]')[0].click();
    expect(deps.go).toHaveBeenCalledWith('info');
  });

  it('copes with a kit that has no info block', async () => {
    const { all } = await shown(openKit({ kit: { assets: [{}], music: [] } }));
    expect(label(all)).toBe('Add claims');
    expect(stat(all, 'claims')).toBe('0');
  });

  it('lists notes to review once problems, media and claims are fine', async () => {
    const { all } = await shown(openKit({ kitCheck: { errors: [], notes: ['style tone is loud', 'b', 'c'] } }));
    expect(next(all)).toContain('3 notes to review');
    expect(tone(all)).toBe('3 notes');
    expect(label(all)).toContain('Review in');
  });

  it('asks for a template once the kit checks clean and none is picked', async () => {
    const { all } = await shown(openKit({ templateId: null }));
    expect(next(all)).toContain('Pick a template');
    expect(label(all)).toBe('Open in Kits');
  });

  it('is ready to preview when everything is in place', async () => {
    const { all, deps } = await shown(openKit());
    expect(tone(all)).toBe('Ready');
    expect(label(all)).toBe('Preview');
    all('[data-card="kit"] [data-cmd="kit-next"]')[0].click();
    expect(deps.go).toHaveBeenCalledWith('preview');
  });

  it('shows the kit counts from the list row when the kit is not open', async () => {
    const { all } = await shown({ kits: [kitRow('k', { assets: 4, claims: 6 })] });
    expect(stat(all, 'assets')).toBe('4');
    expect(stat(all, 'claims')).toBe('6');
  });

  it('selects the kit before going when a stat button is pressed for a kit that is not open', async () => {
    const { all, store, deps } = await shown({ kits: [kitRow('k')] });
    all('[data-card="kit"] [data-stat="assets"]')[0].click();
    expect(store.selectKit).toHaveBeenCalledWith('k');
    expect(deps.go).toHaveBeenCalledWith('kits');
  });

  it('does not reselect a kit that is already open', async () => {
    const { all, store } = await shown(openKit());
    all('[data-card="kit"] [data-stat="assets"]')[0].click();
    expect(store.selectKit).not.toHaveBeenCalled();
  });

  it('disables the stat buttons when there is no kit', async () => {
    const { all } = await shown();
    expect(all('[data-card="kit"] [data-stat]').every((b) => (b as HTMLButtonElement).disabled)).toBe(true);
  });

  it('updates the card when the kit check arrives', async () => {
    const { all, state, emit } = await shown(openKit({ kitCheck: null }));
    state.kitCheck = { errors: [], notes: [] };
    emit('kitCheck');
    expect(tone(all)).toBe('Ready');
  });
});

describe('template card', () => {
  const tpl = (over: Record<string, unknown> = {}) => ({ id: 't', name: 'Launch', origin: 'builtin', version: 'v2', cuts: [{ id: '30s', seconds: 30 }, { id: '15s', seconds: 15 }], aspects: ['16:9', '886:1920'], ...over });
  const card = (all: (s: string) => HTMLElement[], sel: string): string => all(`[data-card="template"] ${sel}`)[0].textContent ?? '';

  it('asks to pick a template when none is chosen', async () => {
    const { all } = await mount();
    expect(card(all, '.cv-home-card-name')).toBe('No template chosen');
    expect(card(all, '[data-tpl-main]')).toBe('Pick a template');
    expect(all('[data-card="template"] [data-tpl-main]')[0].getAttribute('data-go')).toBe('templates');
    expect(card(all, '[data-fact="music"] b')).toBe('-');
  });

  it('summarises the chosen template with version, cut count and aspects', async () => {
    const { all } = await mount({ templates: [tplRow('t', { name: 'Launch' })], templateId: 't', template: tpl() });
    expect(card(all, '.cv-home-card-name')).toBe('Launch');
    expect(card(all, '.cv-home-card-meta')).toBe('v2 · 2 cuts · 16:9 9:19');
    expect(card(all, '.cv-home-tone')).toBe('Built in');
    expect(card(all, '[data-tpl-main]')).toBe('Open in Editor');
    expect(all('[data-card="template"] [data-tpl-main]')[0].getAttribute('data-go')).toBe('editor');
  });

  it('does not double the v in the version and says one cut for a single cut', async () => {
    const { all } = await mount({ templateId: 't', template: tpl({ version: '3', cuts: [{ id: 'a' }] }) });
    expect(card(all, '.cv-home-card-meta')).toBe('v3 · 1 cut · 16:9 9:19');
  });

  it('prefers the draft over the saved template and flags unsaved edits', async () => {
    const { all } = await mount({ templateId: 't', template: tpl(), templateDraft: tpl({ name: 'Draft name' }), dirty: true });
    expect(card(all, '.cv-home-card-name')).toBe('Draft name');
    expect(card(all, '.cv-home-tone')).toBe('Unsaved');
    expect(all('[data-card="template"] .cv-home-tone')[0].getAttribute('data-tone')).toBe('warn');
    expect(card(all, '.cv-home-next')).toContain('not yet saved');
  });

  it('marks a user template as yours', async () => {
    const { all } = await mount({ templateId: 't', template: tpl({ origin: 'user' }) });
    expect(card(all, '.cv-home-tone')).toBe('Yours');
  });

  it('shows the selected cut with its length, the aspect and the music', async () => {
    const kit = { assets: [], music: [{ id: 'm1', title: 'Rise' }, { id: 'm2', title: '' }], info: {} };
    const a = await mount({ templateId: 't', template: tpl(), kit, kitId: null, selection: { cut: '30s', aspect: '886:1920', track: 'm1' } });
    expect(card(a.all, '[data-fact="cut"] b')).toBe('30s · 30s');
    expect(card(a.all, '[data-fact="aspect"] b')).toBe('9:19');
    expect(card(a.all, '[data-fact="music"] b')).toBe('Rise');
    const b = await mount({ templateId: 't', template: tpl(), kit, selection: { track: 'm2' } });
    expect(card(b.all, '[data-fact="music"] b')).toBe('m2');
    expect(card(b.all, '[data-fact="cut"] b')).toBe('-');
    expect(card(b.all, '[data-fact="aspect"] b')).toBe('-');
  });

  it('says silent when the template has no track chosen', async () => {
    const { all } = await mount({ templateId: 't', template: tpl() });
    expect(card(all, '[data-fact="music"] b')).toBe('Silent');
  });

  it('names the latest output and counts outputs', async () => {
    const jobs = {
      a: { id: 'a', kind: 'film', state: 'done', ended: 10, params: {}, result: { file: '/o/old.mp4' } },
      b: { id: 'b', kind: 'film', state: 'done', ended: 20, params: {}, result: { file: '/o/new.mp4' } },
    };
    const { all } = await mount({ templateId: 't', template: tpl(), jobs });
    expect(card(all, '[data-fact="outputs"] b')).toBe('2');
    expect(card(all, '.cv-home-next')).toContain('new.mp4');
  });

  it('suggests rendering when there are no outputs yet', async () => {
    const { all } = await mount({ templateId: 't', template: tpl() });
    expect(card(all, '[data-fact="outputs"] b')).toBe('0');
    expect(card(all, '.cv-home-next')).toContain('No outputs yet');
  });
});

describe('side panel', () => {
  it('hides and shows the side panel and remembers the choice', async () => {
    const { screen, $ } = await mount();
    $('.cv-home-nav-hide').click();
    expect(screen.root.classList.contains('is-nav-hidden')).toBe(true);
    expect(localStorage.getItem('formpromo.homeNavHidden')).toBe('1');
    $('.cv-home-nav-show').click();
    expect(screen.root.classList.contains('is-nav-hidden')).toBe(false);
    expect(localStorage.getItem('formpromo.homeNavHidden')).toBe('0');
  });

  it('restores a saved width and hidden state', async () => {
    localStorage.setItem('formpromo.homeNav', ' 300px ');
    localStorage.setItem('formpromo.homeNavHidden', '1');
    const { screen } = await mount();
    expect(screen.root.style.getPropertyValue('--cv-home-nav-w')).toBe('300px');
    expect(screen.root.classList.contains('is-nav-hidden')).toBe(true);
  });

  it('resizes by dragging within 180 and 420 pixels and collapses below 120', async () => {
    const { screen, $ } = await mount();
    const nav = $('.cv-home-nav');
    nav.getBoundingClientRect = () => ({ width: 232 }) as DOMRect;
    const bar = $('.cv-home-resizer');
    const down = new Event('pointerdown', { bubbles: true, cancelable: true });
    Object.defineProperty(down, 'clientX', { value: 100 });
    bar.dispatchEvent(down);
    const move = (x: number): void => {
      const e = new Event('pointermove');
      Object.defineProperty(e, 'clientX', { value: x });
      window.dispatchEvent(e);
    };
    move(150);
    expect(screen.root.style.getPropertyValue('--cv-home-nav-w')).toBe('282px');
    move(900);
    expect(screen.root.style.getPropertyValue('--cv-home-nav-w')).toBe('420px');
    move(30);
    expect(screen.root.style.getPropertyValue('--cv-home-nav-w')).toBe('180px');
    expect(screen.root.classList.contains('is-nav-hidden')).toBe(false);
    move(-50);
    expect(screen.root.classList.contains('is-nav-hidden')).toBe(true);
    move(150);
    expect(screen.root.classList.contains('is-nav-hidden')).toBe(false);
    move(-50);
    window.dispatchEvent(new Event('pointerup'));
    expect(localStorage.getItem('formpromo.homeNavHidden')).toBe('1');
    expect(bar.classList.contains('is-dragging')).toBe(false);
  });
});

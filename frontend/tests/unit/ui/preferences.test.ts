import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Emitter } from '@src/engine/events';
import { Prefs, PREFS_KEY } from '@src/engine/prefs';
import { LICENCE_PRESETS } from '@src/engine/catalog';
import { Preferences } from '@src/ui/preferences';
import { OFFERED, OWN_LOOKS, STORAGE_KEY as THEME_KEY, THEMES, readChoice } from '@src/ui/themes';
import { VERSION } from '@src/version';

interface Agents { policy: 'ask' | 'allowed' | 'blocked'; forced: boolean; remembered: string[] }

const makeStore = (patch: Record<string, unknown> = {}) => ({
  state: {
    boot: { version: '7.7.7', roots: { workspace: '/ws', kits: '/ws/kits', templates_user: '/ws/templates', data: '/data', data_source: 'default', agent: '/agent' } },
    agents: { policy: 'ask', forced: false, remembered: [] } as Agents,
    outputs: [] as unknown[],
    ...patch,
  } as Record<string, unknown> & { agents: Agents; outputs: unknown[] },
  events: new Emitter<Record<string, unknown>>(),
  setPolicy: vi.fn().mockResolvedValue(undefined),
  forgetAgents: vi.fn().mockResolvedValue(undefined),
});

let store: ReturnType<typeof makeStore>;
let prefs: Prefs;
let toast: ReturnType<typeof vi.fn>;
let go: ReturnType<typeof vi.fn>;
let confirm: ReturnType<typeof vi.fn>;
let dlg: Preferences;

const build = (): void => {
  prefs = new Prefs();
  dlg = new Preferences({ store, prefs, toast, go, dialogs: { confirm }, icons: () => '' } as never);
};

const root = (): HTMLElement => document.querySelector('[data-automation-id="preferences"]') as HTMLElement;
const auto = <T extends HTMLElement = HTMLElement>(id: string): T => root().querySelector(`[data-automation-id="preferences.${id}"]`) as T;
const input = (rowId: string): HTMLInputElement => auto(rowId).querySelector('input') as HTMLInputElement;
const change = (n: Element): void => void n.dispatchEvent(new Event('change', { bubbles: true }));
const tap = (n: Element): void => void n.dispatchEvent(new Event('click', { bubbles: true, cancelable: true }));
const frame = (): HTMLElement => document.querySelector('.fp-prefs-dlg') as HTMLElement;

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '<div id="overlay-root"></div>';
  document.documentElement.removeAttribute('style');
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} unobserve(): void {} });
  store = makeStore();
  toast = vi.fn();
  go = vi.fn();
  confirm = vi.fn().mockResolvedValue(true);
  build();
});

afterEach(() => {
  dlg.close();
  vi.unstubAllGlobals();
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('opening', () => {
  it('is closed until opened and opens a dialog with six sections', () => {
    expect(dlg.isOpen).toBe(false);
    dlg.open();
    expect(dlg.isOpen).toBe(true);
    const names = Array.from(root().querySelectorAll('.fp-prefs-sec')).map((s) => (s as HTMLElement).dataset.section);
    expect(names).toEqual(['General', 'Interface', 'Workspace', 'Outputs', 'Plugins', 'Providers']);
    expect(root().querySelectorAll('.fp-prefs-railtab')).toHaveLength(6);
  });

  it('builds the dialog once and reopens the same one', () => {
    dlg.open();
    dlg.close();
    dlg.open();
    expect(document.querySelectorAll('[data-automation-id="preferences"]')).toHaveLength(1);
  });

  it('closes from the Done button and from close', () => {
    dlg.open();
    auto('done').click();
    expect(dlg.isOpen).toBe(false);
    dlg.open();
    dlg.close();
    expect(dlg.isOpen).toBe(false);
  });

  it('marks the requested section current and selects its tab', () => {
    dlg.open('Plugins');
    const active = Array.from(root().querySelectorAll('.fp-prefs-railtab.is-active')).map((t) => (t as HTMLElement).dataset.section);
    expect(active).toEqual(['Plugins']);
    expect(root().querySelector('.fp-prefs-sec.is-current')?.getAttribute('data-section')).toBe('Plugins');
    expect(root().querySelector('.fp-prefs-railtab[data-section="Plugins"]')?.getAttribute('aria-selected')).toBe('true');
    expect(root().querySelector('.fp-prefs-railtab[data-section="General"]')?.getAttribute('aria-selected')).toBe('false');
  });

  it('switches the current section from a tab click', () => {
    dlg.open();
    (root().querySelector('.fp-prefs-railtab[data-section="Workspace"]') as HTMLButtonElement).click();
    expect(root().querySelector('.fp-prefs-sec.is-current')?.getAttribute('data-section')).toBe('Workspace');
  });

  it('folds and unfolds a section from its header', () => {
    dlg.open();
    const sec = root().querySelector('.fp-prefs-sec[data-section="Outputs"]') as HTMLElement;
    const head = sec.querySelector('.fp-prefs-sechead') as HTMLButtonElement;
    const body = sec.querySelector('.fp-prefs-secbody') as HTMLElement;
    head.click();
    expect(sec.classList.contains('is-folded')).toBe(true);
    expect(body.hidden).toBe(true);
    expect(head.getAttribute('aria-expanded')).toBe('false');
    head.click();
    expect(sec.classList.contains('is-folded')).toBe(false);
    expect(body.hidden).toBe(false);
  });

  it('collapses the rail from its button and remembers it for the next window', () => {
    dlg.open();
    const fold = root().querySelector('.fp-prefs-fold') as HTMLButtonElement;
    expect(frame().classList.contains('is-rail-collapsed')).toBe(false);
    fold.click();
    expect(frame().classList.contains('is-rail-collapsed')).toBe(true);
    expect(localStorage.getItem('formpromo.prefsRailCollapsed')).toBe('1');
    expect(fold.getAttribute('aria-expanded')).toBe('false');
    fold.click();
    expect(localStorage.getItem('formpromo.prefsRailCollapsed')).toBe('0');
    dlg.close();
    document.body.innerHTML = '<div id="overlay-root"></div>';
    localStorage.setItem('formpromo.prefsRailCollapsed', '1');
    build();
    dlg.open();
    expect(frame().classList.contains('is-rail-collapsed')).toBe(true);
  });
});

describe('startup toggles', () => {
  it('show the stored preferences when opened', () => {
    prefs.set({ autoShowHome: false, startOnTemplates: true, reopenLast: false });
    dlg.open();
    expect(input('autoShowHome').checked).toBe(false);
    expect(input('startOnTemplates').checked).toBe(true);
    expect(input('reopenLast').checked).toBe(false);
  });

  it('write a change back to the preferences and persist it', () => {
    dlg.open();
    const sw = input('reopenLast');
    sw.checked = false;
    change(sw);
    expect(prefs.value.reopenLast).toBe(false);
    expect(JSON.parse(localStorage.getItem(PREFS_KEY) as string).reopenLast).toBe(false);
  });

  it('pick up a preference changed elsewhere the next time the dialog opens', () => {
    dlg.open();
    dlg.close();
    prefs.set({ reduceMotion: true });
    dlg.open();
    expect(input('reduceMotion').checked).toBe(true);
  });
});

describe('licence and role', () => {
  it('shows the saved values and offers the licence presets', () => {
    prefs.set({ licence: 'CC0', role: 'Hero' });
    dlg.open();
    expect(input('licence').value).toBe('CC0');
    expect(input('role').value).toBe('Hero');
    const options = Array.from(root().querySelectorAll('#fp-prefs-licences option')).map((o) => o.getAttribute('value'));
    expect(options).toEqual(LICENCE_PRESETS);
    expect(input('licence').getAttribute('list')).toBe('fp-prefs-licences');
  });

  it('trims what is typed before saving it', () => {
    dlg.open();
    const lic = input('licence');
    lic.value = '  CC BY 4.0  ';
    change(lic);
    expect(prefs.value.licence).toBe('CC BY 4.0');
    const role = input('role');
    role.value = '\tLogo ';
    change(role);
    expect(prefs.value.role).toBe('Logo');
  });
});

describe('storage paths and version', () => {
  const paths = (): string[] => Array.from(root().querySelectorAll('.fp-prefs-path')).map((p) => p.textContent ?? '');

  it('lists every folder the engine reports', () => {
    dlg.open();
    expect(paths()).toEqual(['/ws', '/ws/kits', '/ws/templates', '/data', '/agent']);
    expect((root().querySelector('.fp-prefs-path') as HTMLElement).title).toBe('/ws');
  });

  it('says a folder is not reported when the engine leaves it out', () => {
    store.state.boot = { version: '1', roots: { workspace: '/ws' } };
    dlg.open();
    const list = paths();
    expect(list[0]).toBe('/ws');
    expect(list.slice(1).every((p) => p === 'Not reported by the engine')).toBe(true);
  });

  it('copes with no boot information at all', () => {
    store.state.boot = null;
    dlg.open();
    expect(paths().every((p) => p === 'Not reported by the engine')).toBe(true);
    expect(root().textContent).toContain(`formpromo v${VERSION}, engine offline`);
  });

  it('names the app version and the engine version', () => {
    dlg.open();
    expect(root().textContent).toContain(`formpromo v${VERSION}, engine 7.7.7`);
  });

  it('mentions the data folder variable only when the engine took it from there', () => {
    dlg.open();
    expect(root().textContent).not.toContain('FORMPROMO_DATA_DIR');
    dlg.close();
    (store.state.boot as { roots: Record<string, string> }).roots.data_source = 'env';
    dlg.open();
    expect(root().textContent).toContain('FORMPROMO_DATA_DIR');
  });
});

describe('theme and accent', () => {
  it('offers a chip per theme and marks the saved one active', () => {
    localStorage.setItem(THEME_KEY, JSON.stringify({ theme: 'midnight', accentColor: '#60a5fa' }));
    dlg.open();
    expect(root().querySelectorAll('.fp-theme-chip')).toHaveLength(OFFERED.length + OWN_LOOKS.length);
    expect(OFFERED).toHaveLength(26);
    const active = Array.from(root().querySelectorAll('.fp-theme-chip.is-active')).map((c) => c.getAttribute('data-automation-id'));
    expect(active).toEqual(['preferences.theme.midnight']);
  });

  it('applies and saves a theme from a chip click', () => {
    dlg.open();
    auto('theme.forest').click();
    expect(readChoice().theme).toBe('forest');
    expect(document.documentElement.style.getPropertyValue('--bg-primary')).toBe(THEMES.forest.vars['--bg-primary']);
    expect(auto('theme.forest').classList.contains('is-active')).toBe(true);
    expect(auto('theme.studio').classList.contains('is-active')).toBe(false);
  });

  it('applies an accent swatch and marks it', () => {
    dlg.open();
    const swatch = root().querySelector('.fp-accent[data-c="#22c55e"]') as HTMLButtonElement;
    tap(swatch);
    expect(readChoice().accentColor).toBe('#22c55e');
    expect(document.documentElement.style.getPropertyValue('--accent-color')).toBe('#22c55e');
    expect(swatch.classList.contains('is-active')).toBe(true);
    expect(root().querySelectorAll('.fp-accent.is-active')).toHaveLength(1);
  });

  it('applies a custom accent from the colour picker', () => {
    dlg.open();
    const picker = root().querySelector('.fp-color') as HTMLInputElement;
    picker.value = '#123456';
    picker.dispatchEvent(new Event('input', { bubbles: true }));
    expect(readChoice().accentColor).toBe('#123456');
    expect(root().querySelectorAll('.fp-accent.is-active')).toHaveLength(0);
  });

  it('applies the accent strength from the slider and clamps a typed value', () => {
    dlg.open();
    const strength = auto('intensity');
    const num = strength.querySelector('.input') as HTMLInputElement;
    num.value = '0.5';
    change(num);
    expect(readChoice().intensity).toBe(0.5);
    num.value = '9';
    change(num);
    expect(readChoice().intensity).toBe(1.5);
  });

  it('shows the saved accent and strength when opened', () => {
    localStorage.setItem(THEME_KEY, JSON.stringify({ theme: 'studio', accentColor: '#fbbf24', intensity: 0.25 }));
    dlg.open();
    expect(root().querySelector('.fp-accent[data-c="#fbbf24"]')?.classList.contains('is-active')).toBe(true);
    expect((auto('intensity').querySelector('.input') as HTMLInputElement).value).toBe('0.25');
  });
});

describe('terminal settings', () => {
  it('shows the saved open state', () => {
    prefs.set({ dock: { open: true, h: 333 } });
    dlg.open();
    expect(input('dockOpen').checked).toBe(true);
  });

  it('offers no terminal height row, since the dock keeps its own size', () => {
    dlg.open();
    expect(auto('dockHeight')).toBeNull();
    expect(auto('dockOpen')).not.toBeNull();
  });

  it('asks the shell to toggle the terminal only when the switch disagrees with it', () => {
    dlg.open();
    const sw = input('dockOpen');
    sw.checked = true;
    change(sw);
    expect(go).toHaveBeenCalledWith('terminal');
    go.mockClear();
    sw.checked = false;
    change(sw);
    expect(go).not.toHaveBeenCalled();
  });

  it('follows the preference when the terminal is opened elsewhere', () => {
    dlg.open();
    prefs.set({ dock: { open: true, h: 280 } });
    expect(input('dockOpen').checked).toBe(true);
  });
});

describe('remembered selection', () => {
  it('forgets the kit, template, recent kits and selection and says so', () => {
    prefs.set({ kitId: 'k', templateId: 't', recentKits: ['a', 'b'], selection: { cut: 'c', aspect: '16:9', track: 'x' }, page: 'preview' });
    dlg.open();
    auto('forgetSelection').click();
    expect(prefs.value.kitId).toBeNull();
    expect(prefs.value.templateId).toBeNull();
    expect(prefs.value.recentKits).toEqual([]);
    expect(prefs.value.selection).toEqual({ cut: null, aspect: null, track: null });
    expect(prefs.value.page).toBe('preview');
    expect(toast).toHaveBeenCalledWith(expect.any(String), 'info');
  });
});

describe('page links', () => {
  it('closes and goes to the outputs page', () => {
    dlg.open();
    auto('openOutputs').click();
    expect(dlg.isOpen).toBe(false);
    expect(go).toHaveBeenCalledWith('outputs');
  });

  it('closes and goes to the agents page', () => {
    dlg.open();
    auto('openAgents').click();
    expect(dlg.isOpen).toBe(false);
    expect(go).toHaveBeenCalledWith('agents');
  });
});

describe('agent policy', () => {
  const seg = (v: string): HTMLButtonElement => auto('policy').querySelector(`.seg button[data-v="${v}"]`) as HTMLButtonElement;

  it('marks the current policy and describes it', () => {
    store.state.agents.policy = 'blocked';
    dlg.open();
    expect(seg('blocked').classList.contains('is-active')).toBe(true);
    expect(seg('ask').classList.contains('is-active')).toBe(false);
    const note = auto('policy').nextElementSibling as HTMLElement;
    expect(note.textContent).toContain('No agent outside this window');
  });

  it('sends the chosen policy to the store', () => {
    dlg.open();
    tap(seg('allowed'));
    expect(store.setPolicy).toHaveBeenCalledTimes(1);
    expect(store.setPolicy).toHaveBeenCalledWith('allowed');
    expect(seg('allowed').classList.contains('is-active')).toBe(true);
  });

  it('shows the reason in a toast when the store refuses', async () => {
    store.setPolicy.mockRejectedValue(new Error('engine said no'));
    dlg.open();
    tap(seg('blocked'));
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('engine said no', 'error'));
  });

  it('turns every choice off and explains when the policy is forced', () => {
    store.state.agents.forced = true;
    dlg.open();
    expect(Array.from(auto('policy').querySelectorAll('button')).every((b) => b.disabled)).toBe(true);
    expect((auto('policy').nextElementSibling as HTMLElement).textContent).toContain('FORMPROMO_AGENTS');
  });

  it('updates when the agents state changes while open', () => {
    dlg.open();
    store.state.agents = { policy: 'allowed', forced: false, remembered: [] };
    store.events.emit('agents', store.state);
    expect(seg('allowed').classList.contains('is-active')).toBe(true);
  });

  it('enables forgetting remembered agents only when there are some', async () => {
    dlg.open();
    expect(auto<HTMLButtonElement>('forgetAgents').disabled).toBe(true);
    store.state.agents = { policy: 'ask', forced: false, remembered: ['agent-one'] };
    store.events.emit('agents', store.state);
    const forget = auto<HTMLButtonElement>('forgetAgents');
    expect(forget.disabled).toBe(false);
    forget.click();
    expect(store.forgetAgents).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith(expect.any(String), 'info'));
  });

  it('shows the reason when forgetting fails', async () => {
    store.state.agents = { policy: 'ask', forced: false, remembered: ['x'] };
    store.forgetAgents.mockRejectedValue(new Error('locked'));
    dlg.open();
    auto('forgetAgents').click();
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('locked', 'error'));
  });
});

describe('connected apps', () => {
  const app = (name: string, patch: Record<string, unknown> = {}) => ({ name, label: name.toUpperCase(), makes: 'x', available: false, running: false, ...patch });
  const rows = (): Array<{ label: string; state: string | null; text: string }> => Array.from(root().querySelectorAll('.fp-prefs-app')).map((r) => ({
    label: r.querySelector('.fp-prefs-label')?.textContent ?? '',
    state: r.querySelector('.fp-prefs-appstate')?.getAttribute('data-state') ?? null,
    text: r.querySelector('.fp-prefs-appstate span')?.textContent ?? '',
  }));

  it('is hidden when the engine reports none of the three apps', () => {
    store.state.outputs = [app('film')];
    dlg.open();
    expect(rows()).toEqual([]);
    expect((root().querySelector('.fp-prefs-apps') as HTMLElement).hidden).toBe(true);
  });

  it('shows running, installed and missing apps with their details', () => {
    store.state.outputs = [
      app('film'),
      app('formcut', { running: true, available: true, version: '2.1' }),
      app('formvfx', { available: true, found: '/opt/vfx' }),
      app('formencoder', { reason: 'Not installed here' }),
    ];
    dlg.open();
    expect(rows()).toEqual([
      { label: 'FORMCUT', state: 'up', text: 'Running, 2.1' },
      { label: 'FORMVFX', state: 'found', text: 'Installed at /opt/vfx' },
      { label: 'FORMENCODER', state: 'missing', text: 'Not installed here' },
    ]);
  });

  it('says Not found for a missing app without a reason and drops the version when absent', () => {
    store.state.outputs = [app('formcut'), app('formvfx', { running: true }), app('formencoder', { available: true })];
    dlg.open();
    expect(rows().map((r) => r.text)).toEqual(['Not found', 'Running', 'Installed']);
  });

  it('refreshes when the outputs change while open', () => {
    dlg.open();
    expect(rows()).toEqual([]);
    store.state.outputs = [app('formcut', { running: true })];
    store.events.emit('outputs', store.state);
    expect(rows()).toHaveLength(1);
    expect((root().querySelector('.fp-prefs-apps') as HTMLElement).hidden).toBe(false);
  });
});

describe('reset all', () => {
  let reload: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    reload = vi.fn();
    vi.stubGlobal('location', { reload });
    localStorage.setItem('formpromo.prefs', '{}');
    localStorage.setItem('formpromo.other', 'x');
    localStorage.setItem(THEME_KEY, '{}');
    localStorage.setItem('unrelated', 'keep');
  });

  it('asks first and does nothing when declined', async () => {
    confirm.mockResolvedValue(false);
    dlg.open();
    auto('resetAll').click();
    await vi.waitFor(() => expect(confirm).toHaveBeenCalledTimes(1));
    await Promise.resolve();
    expect(localStorage.getItem('formpromo.other')).toBe('x');
    expect(reload).not.toHaveBeenCalled();
    expect(dlg.isOpen).toBe(false);
  });

  it('asks as a dangerous action', async () => {
    dlg.open();
    auto('resetAll').click();
    await vi.waitFor(() => expect(confirm).toHaveBeenCalled());
    expect(confirm.mock.calls[0][0]).toMatchObject({ danger: true });
  });

  it('clears the formpromo keys and the theme key, keeps others and reloads when confirmed', async () => {
    dlg.open();
    auto('resetAll').click();
    await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    expect(localStorage.getItem('formpromo.prefs')).toBeNull();
    expect(localStorage.getItem('formpromo.other')).toBeNull();
    expect(localStorage.getItem(THEME_KEY)).toBeNull();
    expect(localStorage.getItem('unrelated')).toBe('keep');
  });
});

describe('About', () => {
  it('holds the third-party notices under General', () => {
    dlg.open();
    const notices = auto('notices');
    expect(notices?.tagName).toBe('DETAILS');
    expect(notices.closest('.fp-prefs-group')?.querySelector('.fp-prefs-gtitle')?.textContent).toBe('About');
  });
});

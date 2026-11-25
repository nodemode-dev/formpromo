import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface Entry {
  name: string;
  path: string;
  dir: boolean;
  size: number;
  mtime: number;
}

const h = vi.hoisted(() => ({
  api: vi.fn(),
  toast: vi.fn(),
  open: vi.fn(),
  save: vi.fn(),
}));

vi.mock('@src/engine/client', () => ({ api: h.api }));
vi.mock('@src/ui/toast', () => ({ toast: h.toast }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: h.open, save: h.save }));

const ROOTS = { places: [{ name: 'Home', path: '/home/u' }, { name: 'Media', path: '/media' }], home: '/home/u', sep: '/' };

const file = (name: string, size = 10, dir = '/home/u'): Entry => ({ name, path: `${dir}/${name}`, dir: false, size, mtime: 0 });
const folder = (name: string, dir = '/home/u'): Entry => ({ name, path: `${dir}/${name}`, dir: true, size: 0, mtime: 0 });

function serve(listings: Record<string, { entries: Entry[]; parent?: string | null; truncated?: boolean }>) {
  h.api.mockImplementation(async (url: string) => {
    if (url === '/api/fs/roots') return ROOTS;
    const u = new URL(url, 'http://x');
    const path = u.searchParams.get('path') ?? '';
    const l = listings[path];
    if (!l) throw new Error(`no such folder ${path}`);
    return { path, parent: l.parent ?? null, entries: l.entries, truncated: !!l.truncated };
  });
}

const flush = async (): Promise<void> => {
  for (let i = 0; i < 6; i += 1) await new Promise((r) => setTimeout(r, 0));
};

const root = (): HTMLElement => document.getElementById('overlay-root') as HTMLElement;
const rows = (): HTMLElement[] => Array.from(root().querySelectorAll<HTMLElement>('.fp-files-row'));
const names = (): string[] => rows().map((r) => r.querySelector('.fp-files-n')?.textContent ?? '');
const button = (label: string): HTMLButtonElement => Array.from(root().querySelectorAll<HTMLButtonElement>('.dialog-foot button')).find((b) => b.textContent === label) as HTMLButtonElement;
const listCalls = (): string[] => h.api.mock.calls.map((c) => c[0] as string).filter((u) => u.startsWith('/api/fs/list'));
const pathOf = (u: string): string => new URL(u, 'http://x').searchParams.get('path') ?? '';
const rowFor = (name: string): HTMLElement => rows().find((r) => r.querySelector('.fp-files-n')?.textContent === name) as HTMLElement;

async function load() {
  vi.resetModules();
  return import('@src/ui/file-dialog');
}

async function start(opts: Parameters<Awaited<ReturnType<typeof load>>['pickFiles']>[0]) {
  const { pickFiles } = await load();
  const result = pickFiles(opts);
  await flush();
  return { done: result };
}

beforeEach(() => {
  document.body.innerHTML = '<div id="overlay-root"></div>';
  h.api.mockReset();
  h.toast.mockReset();
  h.open.mockReset();
  h.save.mockReset();
});

afterEach(() => {
  delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
});

describe('browsing', () => {
  it('lists the home folder first, hiding hidden files', async () => {
    serve({ '/home/u': { entries: [file('a.png')] } });
    const { done: p } = await start({ title: 'Open', mode: 'open' });
    expect(h.api.mock.calls[0][0]).toBe('/api/fs/roots');
    expect(listCalls()).toEqual(['/api/fs/list?path=%2Fhome%2Fu&hidden=false']);
    expect(names()).toEqual(['a.png']);
    button('Cancel').click();
    await p;
  });

  it('shows the places and marks the one being shown', async () => {
    serve({ '/home/u': { entries: [] } });
    const { done: p } = await start({ title: 'Open', mode: 'open' });
    const places = Array.from(root().querySelectorAll<HTMLElement>('.fp-files-place'));
    expect(places.map((b) => b.textContent)).toEqual(['Home', 'Media']);
    expect(places[0].classList.contains('is-active')).toBe(true);
    expect(places[1].classList.contains('is-active')).toBe(false);
    button('Cancel').click();
    await p;
  });

  it('shows sizes in B, KB, MB and GB and none for folders', async () => {
    serve({ '/home/u': { entries: [file('b', 500), file('k', 2048), file('m', 5 * 1024 * 1024), file('g', 3 * 1024 ** 3), folder('d')] } });
    const { done: p } = await start({ title: 'Open', mode: 'open' });
    const size = (n: string): string => rowFor(n).querySelector('.fp-files-s')?.textContent ?? '';
    expect(size('b')).toBe('500 B');
    expect(size('k')).toBe('2 KB');
    expect(size('m')).toBe('5.0 MB');
    expect(size('g')).toBe('3.00 GB');
    expect(size('d')).toBe('');
    button('Cancel').click();
    await p;
  });

  it('filters files by extension, case insensitively, and keeps folders', async () => {
    serve({ '/home/u': { entries: [file('a.PNG'), file('b.txt'), file('c.png'), folder('sub')] } });
    const { done: p } = await start({ title: 'Open', mode: 'open', extensions: ['.png'] });
    expect(names()).toEqual(['a.PNG', 'c.png', 'sub']);
    button('Cancel').click();
    await p;
  });

  it('shows only folders when choosing a folder', async () => {
    serve({ '/home/u': { entries: [file('a.png'), folder('sub')] } });
    const { done: p } = await start({ title: 'Folder', mode: 'folder' });
    expect(names()).toEqual(['sub']);
    button('Cancel').click();
    await p;
  });

  it('says nothing is here for an empty folder and notes a truncated listing', async () => {
    serve({ '/home/u': { entries: [] }, '/big': { entries: [file('a', 1, '/big')], truncated: true } });
    const { done: p } = await start({ title: 'Open', mode: 'open' });
    const status = (): string => root().querySelector('.fp-files-status')?.textContent ?? '';
    expect(status()).toBe('Nothing here');
    const path = root().querySelector('.fp-files-path') as HTMLInputElement;
    path.value = '/big';
    path.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
    await flush();
    expect(status()).toBe('Showing the first 1 items');
    button('Cancel').click();
    await p;
  });

  it('shows an error and keeps the old listing when a folder cannot be opened', async () => {
    serve({ '/home/u': { entries: [file('a.png')] } });
    const { done: p } = await start({ title: 'Open', mode: 'open' });
    const path = root().querySelector('.fp-files-path') as HTMLInputElement;
    path.value = '/nowhere';
    path.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
    await flush();
    const status = root().querySelector('.fp-files-status') as HTMLElement;
    expect(status.textContent).toContain('/nowhere');
    expect(status.classList.contains('is-error')).toBe(true);
    expect(names()).toEqual(['a.png']);
    button('Cancel').click();
    await p;
  });

  it('requests hidden files once the box is ticked', async () => {
    serve({ '/home/u': { entries: [] } });
    const { done: p } = await start({ title: 'Open', mode: 'open' });
    const box = root().querySelector('.fp-files-hidden input') as HTMLInputElement;
    box.checked = true;
    box.dispatchEvent(new Event('change'));
    await flush();
    expect(listCalls().pop()).toContain('hidden=true');
    button('Cancel').click();
    await p;
  });

  it('goes up to the parent and disables Up at the top', async () => {
    serve({ '/home/u': { entries: [], parent: '/home' }, '/home': { entries: [folder('u', '/home')], parent: null } });
    const { done: p } = await start({ title: 'Open', mode: 'open' });
    const up = root().querySelector('[data-up]') as HTMLButtonElement;
    expect(up.disabled).toBe(false);
    up.click();
    await flush();
    expect(pathOf(listCalls().pop() ?? '')).toBe('/home');
    expect(up.disabled).toBe(true);
    up.click();
    await flush();
    expect(listCalls()).toHaveLength(2);
    button('Cancel').click();
    await p;
  });

  it('opens a folder on double click', async () => {
    serve({ '/home/u': { entries: [folder('sub')] }, '/home/u/sub': { entries: [file('in.png', 1, '/home/u/sub')], parent: '/home/u' } });
    const { done: p } = await start({ title: 'Open', mode: 'open' });
    rowFor('sub').dispatchEvent(new Event('dblclick', { bubbles: true }));
    await flush();
    expect(names()).toEqual(['in.png']);
    expect((root().querySelector('.fp-files-path') as HTMLInputElement).value).toBe('/home/u/sub');
    button('Cancel').click();
    await p;
  });

  it('ignores a slow answer for a folder the user already left', async () => {
    let release: (v: unknown) => void = () => undefined;
    h.api.mockImplementation(async (url: string) => {
      if (url === '/api/fs/roots') return ROOTS;
      const path = pathOf(url);
      if (path === '/slow') return new Promise((r) => { release = r; });
      return { path, parent: null, entries: [file(path === '/home/u' ? 'home.png' : 'fast.png', 1, path)], truncated: false };
    });
    const { pickFiles } = await load();
    const p = pickFiles({ title: 'Open', mode: 'open' });
    await flush();
    const path = root().querySelector('.fp-files-path') as HTMLInputElement;
    const enter = (v: string): void => {
      path.value = v;
      path.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
    };
    enter('/slow');
    enter('/fast');
    await flush();
    release({ path: '/slow', parent: null, entries: [file('slow.png', 1, '/slow')], truncated: false });
    await flush();
    expect(names()).toEqual(['fast.png']);
    button('Cancel').click();
    await p;
  });

  it('starts the next dialog in the folder last browsed', async () => {
    serve({ '/home/u': { entries: [folder('sub')] }, '/home/u/sub': { entries: [], parent: '/home/u' } });
    const mod = await load();
    const first = mod.pickFiles({ title: 'Open', mode: 'open' });
    await flush();
    rowFor('sub').dispatchEvent(new Event('dblclick', { bubbles: true }));
    await flush();
    button('Cancel').click();
    await first;
    h.api.mockClear();
    const second = mod.pickFiles({ title: 'Open', mode: 'open' });
    await flush();
    expect(pathOf(listCalls()[0])).toBe('/home/u/sub');
    button('Cancel').click();
    await second;
  });

  it('falls back to the home folder when the last folder is gone', async () => {
    serve({ '/home/u': { entries: [folder('sub')] }, '/home/u/sub': { entries: [], parent: '/home/u' } });
    const mod = await load();
    const first = mod.pickFiles({ title: 'Open', mode: 'open' });
    await flush();
    rowFor('sub').dispatchEvent(new Event('dblclick', { bubbles: true }));
    await flush();
    button('Cancel').click();
    await first;
    serve({ '/home/u': { entries: [file('x.png')] } });
    const second = mod.pickFiles({ title: 'Open', mode: 'open' });
    await flush();
    expect(names()).toEqual(['x.png']);
    button('Cancel').click();
    await second;
  });
});

describe('choosing in open mode', () => {
  it('returns the file opened by double click and removes the dialog', async () => {
    serve({ '/home/u': { entries: [file('a.png'), file('b.png')] } });
    const { done: p } = await start({ title: 'Open', mode: 'open' });
    rowFor('b.png').dispatchEvent(new Event('dblclick', { bubbles: true }));
    await expect(p).resolves.toEqual(['/home/u/b.png']);
    expect(root().querySelector('.scrim')).toBeNull();
  });

  it('returns the selected file from the Open button', async () => {
    serve({ '/home/u': { entries: [file('a.png'), file('b.png')] } });
    const { done: p } = await start({ title: 'Open', mode: 'open' });
    rowFor('a.png').click();
    expect(rowFor('a.png').classList.contains('is-selected')).toBe(true);
    button('Open').click();
    await expect(p).resolves.toEqual(['/home/u/a.png']);
  });

  it('returns null from Cancel', async () => {
    serve({ '/home/u': { entries: [file('a.png')] } });
    const { done: p } = await start({ title: 'Open', mode: 'open' });
    button('Cancel').click();
    await expect(p).resolves.toBeNull();
    expect(root().querySelector('.scrim')).toBeNull();
  });

  it('returns null on Escape', async () => {
    serve({ '/home/u': { entries: [file('a.png')] } });
    const { done: p } = await start({ title: 'Open', mode: 'open' });
    root().querySelector('.scrim')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await expect(p).resolves.toBeNull();
  });

  it('does nothing on Open with no selection', async () => {
    serve({ '/home/u': { entries: [file('a.png')] } });
    const { done: p } = await start({ title: 'Open', mode: 'open' });
    button('Open').click();
    expect(root().querySelector('.scrim')).not.toBeNull();
    button('Cancel').click();
    await p;
  });

  it('opens a selected folder instead of returning it', async () => {
    serve({ '/home/u': { entries: [folder('sub')] }, '/home/u/sub': { entries: [], parent: '/home/u' } });
    const { done: p } = await start({ title: 'Open', mode: 'open' });
    rowFor('sub').click();
    button('Open').click();
    await flush();
    expect((root().querySelector('.fp-files-path') as HTMLInputElement).value).toBe('/home/u/sub');
    button('Cancel').click();
    await p;
  });

  it('selects several files with a modifier when multiple is on and toggles them off', async () => {
    serve({ '/home/u': { entries: [file('a.png'), file('b.png'), file('c.png')] } });
    const { done: p } = await start({ title: 'Open', mode: 'open', multiple: true });
    const click = (n: string, ctrl: boolean): void => {
      rowFor(n).dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: ctrl }));
    };
    click('a.png', false);
    click('b.png', true);
    click('c.png', true);
    click('b.png', true);
    button('Open').click();
    await expect(p).resolves.toEqual(['/home/u/a.png', '/home/u/c.png']);
  });

  it('keeps one selection when multiple is off even with a modifier', async () => {
    serve({ '/home/u': { entries: [file('a.png'), file('b.png')] } });
    const { done: p } = await start({ title: 'Open', mode: 'open' });
    rowFor('a.png').dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
    rowFor('b.png').dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
    button('Open').click();
    await expect(p).resolves.toEqual(['/home/u/b.png']);
  });

  it('moves the selection with the arrow keys and confirms with Enter', async () => {
    serve({ '/home/u': { entries: [file('a.png'), file('b.png'), file('c.png')] } });
    const { done: p } = await start({ title: 'Open', mode: 'open' });
    const list = root().querySelector('.fp-files-list') as HTMLElement;
    const key = (k: string): void => void list.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    key('ArrowDown');
    key('ArrowDown');
    key('ArrowDown');
    key('ArrowDown');
    expect(rowFor('c.png').classList.contains('is-selected')).toBe(true);
    key('ArrowUp');
    expect(rowFor('b.png').classList.contains('is-selected')).toBe(true);
    key('Home');
    expect(rowFor('a.png').classList.contains('is-selected')).toBe(true);
    key('End');
    key('Enter');
    await expect(p).resolves.toEqual(['/home/u/c.png']);
  });

  it('starts from the bottom when ArrowUp is the first key', async () => {
    serve({ '/home/u': { entries: [file('a.png'), file('b.png')] } });
    const { done: p } = await start({ title: 'Open', mode: 'open' });
    const list = root().querySelector('.fp-files-list') as HTMLElement;
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }));
    expect(rowFor('b.png').classList.contains('is-selected')).toBe(true);
    button('Cancel').click();
    await p;
  });

  it('goes to the parent with Backspace', async () => {
    serve({ '/home/u': { entries: [], parent: '/home' }, '/home': { entries: [file('r.png', 1, '/home')], parent: null } });
    const { done: p } = await start({ title: 'Open', mode: 'open' });
    (root().querySelector('.fp-files-list') as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true }));
    await flush();
    expect(names()).toEqual(['r.png']);
    button('Cancel').click();
    await p;
  });
});

describe('choosing a folder', () => {
  it('returns the folder being shown when nothing is selected', async () => {
    serve({ '/home/u': { entries: [folder('sub')] } });
    const { done: p } = await start({ title: 'Folder', mode: 'folder' });
    button('Choose').click();
    await expect(p).resolves.toEqual(['/home/u']);
  });

  it('returns the selected folder', async () => {
    serve({ '/home/u': { entries: [folder('a'), folder('b')] } });
    const { done: p } = await start({ title: 'Folder', mode: 'folder' });
    rowFor('b').click();
    button('Choose').click();
    await expect(p).resolves.toEqual(['/home/u/b']);
  });
});

describe('saving', () => {
  const nameInput = (): HTMLInputElement => root().querySelector('.fp-files-name') as HTMLInputElement;

  it('shows the name box prefilled and returns the folder joined with the name', async () => {
    serve({ '/home/u': { entries: [] } });
    const { done: p } = await start({ title: 'Save', mode: 'save', defaultName: 'film.mp4' });
    expect((root().querySelector('.fp-files-foot') as HTMLElement).hidden).toBe(false);
    expect(nameInput().value).toBe('film.mp4');
    button('Save').click();
    await expect(p).resolves.toEqual(['/home/u/film.mp4']);
  });

  it('hides the name box in the other modes', async () => {
    serve({ '/home/u': { entries: [] } });
    const { done: p } = await start({ title: 'Open', mode: 'open' });
    expect((root().querySelector('.fp-files-foot') as HTMLElement).hidden).toBe(true);
    button('Cancel').click();
    await p;
  });

  it('adds the first extension when the name has none of the allowed ones', async () => {
    serve({ '/home/u': { entries: [] } });
    const { done: p } = await start({ title: 'Save', mode: 'save', extensions: ['mp4', 'mov'], defaultName: 'film' });
    button('Save').click();
    await expect(p).resolves.toEqual(['/home/u/film.mp4']);
  });

  it('keeps a name that already ends in an allowed extension, ignoring case', async () => {
    serve({ '/home/u': { entries: [] } });
    const { done: p } = await start({ title: 'Save', mode: 'save', extensions: ['mp4', 'mov'], defaultName: 'Film.MOV' });
    button('Save').click();
    await expect(p).resolves.toEqual(['/home/u/Film.MOV']);
  });

  it('refuses an empty name and a name with a path separator', async () => {
    serve({ '/home/u': { entries: [] } });
    const { done: p } = await start({ title: 'Save', mode: 'save' });
    nameInput().value = '   ';
    button('Save').click();
    expect(nameInput().classList.contains('is-invalid')).toBe(true);
    nameInput().dispatchEvent(new Event('input'));
    expect(nameInput().classList.contains('is-invalid')).toBe(false);
    nameInput().value = '../evil.mp4';
    button('Save').click();
    expect(nameInput().classList.contains('is-invalid')).toBe(true);
    nameInput().value = 'dir\\evil.mp4';
    button('Save').click();
    expect(root().querySelector('.scrim')).not.toBeNull();
    button('Cancel').click();
    await expect(p).resolves.toBeNull();
  });

  it('trims the name', async () => {
    serve({ '/home/u': { entries: [] } });
    const { done: p } = await start({ title: 'Save', mode: 'save', defaultName: '  out.png  ' });
    button('Save').click();
    await expect(p).resolves.toEqual(['/home/u/out.png']);
  });

  it('confirms with Enter in the name box', async () => {
    serve({ '/home/u': { entries: [] } });
    const { done: p } = await start({ title: 'Save', mode: 'save', defaultName: 'a.png' });
    nameInput().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
    await expect(p).resolves.toEqual(['/home/u/a.png']);
  });

  it('fills the name from a clicked file and saves it on double click', async () => {
    serve({ '/home/u': { entries: [file('old.png')] } });
    const { done: p } = await start({ title: 'Save', mode: 'save' });
    rowFor('old.png').click();
    expect(nameInput().value).toBe('old.png');
    rowFor('old.png').dispatchEvent(new Event('dblclick', { bubbles: true }));
    await expect(p).resolves.toEqual(['/home/u/old.png']);
  });

  it('does not double the separator when the folder already ends with one', async () => {
    h.api.mockImplementation(async (url: string) => (url === '/api/fs/roots' ? { places: [], home: 'C:\\Users\\u\\', sep: '\\' } : { path: 'C:\\Users\\u\\', parent: null, entries: [], truncated: false }));
    const { done: p } = await start({ title: 'Save', mode: 'save', defaultName: 'a.png' });
    button('Save').click();
    await expect(p).resolves.toEqual(['C:\\Users\\u\\a.png']);
  });

  it('joins with the engine separator for a folder without a trailing one', async () => {
    h.api.mockImplementation(async (url: string) => (url === '/api/fs/roots' ? { places: [], home: 'C:\\Users\\u', sep: '\\' } : { path: 'C:\\Users\\u', parent: null, entries: [], truncated: false }));
    const { done: p } = await start({ title: 'Save', mode: 'save', defaultName: 'a.png' });
    button('Save').click();
    await expect(p).resolves.toEqual(['C:\\Users\\u\\a.png']);
  });
});

describe('failures and the native dialog', () => {
  it('toasts and resolves null when the engine cannot list places', async () => {
    h.api.mockRejectedValue(new Error('engine down'));
    const { pickFiles } = await load();
    await expect(pickFiles({ title: 'Open', mode: 'open' })).resolves.toBeNull();
    expect(h.toast).toHaveBeenCalledTimes(1);
    expect(String(h.toast.mock.calls[0][0])).toContain('engine down');
    expect(h.toast.mock.calls[0][1]).toBe('error');
  });

  it('uses the native open dialog in the desktop app with its options', async () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    h.open.mockResolvedValue(['/a.png', '/b.png']);
    const { pickFiles } = await load();
    const out = await pickFiles({ title: 'Pick', mode: 'open', multiple: true, extensions: ['png', 'jpg'] });
    expect(out).toEqual(['/a.png', '/b.png']);
    expect(h.open).toHaveBeenCalledWith({ title: 'Pick', multiple: true, directory: false, filters: [{ name: 'png, jpg', extensions: ['png', 'jpg'] }] });
    expect(h.api).not.toHaveBeenCalled();
  });

  it('wraps a single native pick in a list and asks for directories in folder mode', async () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    h.open.mockResolvedValue('/some/dir');
    const { pickFiles } = await load();
    expect(await pickFiles({ title: 'Dir', mode: 'folder' })).toEqual(['/some/dir']);
    expect(h.open.mock.calls[0][0]).toMatchObject({ directory: true, multiple: false });
    expect(h.open.mock.calls[0][0].filters).toBeUndefined();
  });

  it('returns null when the native dialog is cancelled', async () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    h.open.mockResolvedValue(null);
    h.save.mockResolvedValue(null);
    const { pickFiles } = await load();
    expect(await pickFiles({ title: 'Open', mode: 'open' })).toBeNull();
    expect(await pickFiles({ title: 'Save', mode: 'save' })).toBeNull();
  });

  it('uses the native save dialog with the default name', async () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    h.save.mockResolvedValue('/out/film.mp4');
    const { pickFiles } = await load();
    expect(await pickFiles({ title: 'Save', mode: 'save', defaultName: 'film.mp4', extensions: ['mp4'] })).toEqual(['/out/film.mp4']);
    expect(h.save).toHaveBeenCalledWith({ title: 'Save', defaultPath: 'film.mp4', filters: [{ name: 'mp4', extensions: ['mp4'] }] });
  });

  it('falls back to the built in dialog when the native one fails', async () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    h.open.mockRejectedValue(new Error('no plugin'));
    serve({ '/home/u': { entries: [file('a.png')] } });
    const { done: p } = await start({ title: 'Open', mode: 'open' });
    expect(names()).toEqual(['a.png']);
    button('Cancel').click();
    await p;
  });
});

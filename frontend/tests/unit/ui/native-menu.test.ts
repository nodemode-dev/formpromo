import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Commands } from '@src/ui/commands';
import type { MenuDef } from '@src/ui/menu';
import { MENUS_IN_WINDOW_KEY, NativeMenus, accelerator, isTauriMac, menusInWindow, setMenusInWindow, wantsNativeMenus } from '@src/ui/native-menu';

interface Node {
  kind: string;
  [k: string]: unknown;
}

const api = vi.hoisted(() => ({
  failAccelerator: false,
  failMenu: false,
  appMenu: null as Node | null,
  items: [] as Node[],
}));

vi.mock('@tauri-apps/api/menu', () => {
  const item = (kind: string) => ({
    new: async (opts: Record<string, unknown>) => {
      if (api.failMenu) throw new Error('no menu');
      if (opts.accelerator && api.failAccelerator) throw new Error('bad accelerator');
      const n: Node = { kind, ...opts, setEnabled: vi.fn(async () => undefined), setChecked: vi.fn(async () => undefined) };
      api.items.push(n);
      return n;
    },
  });
  return {
    MenuItem: item('item'),
    CheckMenuItem: item('check'),
    PredefinedMenuItem: item('predefined'),
    Submenu: item('submenu'),
    Menu: {
      new: async (opts: Record<string, unknown>) => {
        const m: Node = { kind: 'menu', ...opts, setAsAppMenu: vi.fn(async () => { api.appMenu = m; }) };
        return m;
      },
    },
  };
});

function setPlatform(p: string): void {
  Object.defineProperty(navigator, 'platform', { value: p, configurable: true });
}

beforeEach(() => {
  localStorage.clear();
  api.failAccelerator = false;
  api.failMenu = false;
  api.appMenu = null;
  api.items = [];
  document.documentElement.className = '';
});

afterEach(() => {
  delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
  setPlatform('Win32');
  vi.useRealTimers();
});

describe('accelerator', () => {
  it('turns Mod into CmdOrCtrl', () => {
    expect(accelerator('Mod+S')).toBe('CmdOrCtrl+S');
  });

  it('orders modifiers whatever the input order', () => {
    expect(accelerator('Shift+Mod+p')).toBe('CmdOrCtrl+Shift+P');
    expect(accelerator('Alt+Ctrl+Shift+K')).toBe('Ctrl+Alt+Shift+K');
  });

  it('accepts digits, function keys and the comma', () => {
    expect(accelerator('Alt+3')).toBe('Alt+3');
    expect(accelerator('F12')).toBe('F12');
    expect(accelerator('Mod+,')).toBe('CmdOrCtrl+,');
  });

  it('returns null for a missing combo', () => {
    expect(accelerator(undefined)).toBeNull();
    expect(accelerator('')).toBeNull();
  });

  it('returns null for a key the native menu cannot take', () => {
    expect(accelerator('Mod+Enter')).toBeNull();
    expect(accelerator('Mod+F13')).toBeNull();
    expect(accelerator('Mod+.')).toBeNull();
  });
});

describe('menu preferences', () => {
  it('defaults to native menus not being forced into the window', () => {
    expect(menusInWindow()).toBe(false);
  });

  it('round trips the in-window choice through storage', () => {
    setMenusInWindow(true);
    expect(localStorage.getItem(MENUS_IN_WINDOW_KEY)).toBe('1');
    expect(menusInWindow()).toBe(true);
    setMenusInWindow(false);
    expect(localStorage.getItem(MENUS_IN_WINDOW_KEY)).toBeNull();
    expect(menusInWindow()).toBe(false);
  });

  it('treats any stored value other than 1 as off', () => {
    localStorage.setItem(MENUS_IN_WINDOW_KEY, 'true');
    expect(menusInWindow()).toBe(false);
  });

  it('survives storage that throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(menusInWindow()).toBe(false);
    expect(() => setMenusInWindow(true)).not.toThrow();
  });
});

describe('native menu choice', () => {
  it('is only a desktop shell window on a Mac', () => {
    expect(isTauriMac()).toBe(false);
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    expect(isTauriMac()).toBe(false);
    setPlatform('MacIntel');
    expect(isTauriMac()).toBe(true);
  });

  it('wants native menus on the desktop Mac unless the window menus are chosen', () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    setPlatform('MacIntel');
    expect(wantsNativeMenus()).toBe(true);
    setMenusInWindow(true);
    expect(wantsNativeMenus()).toBe(false);
  });
});

describe('NativeMenus', () => {
  const noop = (): void => undefined;

  function commands(): Commands {
    const c = new Commands();
    c.add(
      { id: 'about', label: 'About', run: noop },
      { id: 'settings', label: 'Settings', keys: ['Mod+,'], run: noop },
      { id: 'new', label: 'New', keys: ['Mod+N'], run: noop },
      { id: 'weird', label: 'Weird', keys: ['Mod+Enter'], run: noop },
      { id: 'grid', label: 'Grid', run: noop, checked: () => true },
      { id: 'off', label: 'Off', run: noop, enabled: () => false },
      { id: 'window-minimize', label: 'Minimize', run: noop },
    );
    return c;
  }

  const view = (): MenuDef => ({ label: 'View', items: [] });

  const find = (kind: string, text: string): Node | undefined => api.items.find((n) => n.kind === kind && n.text === text);

  it('builds an app menu then one submenu per menu and installs it', async () => {
    const nm = new NativeMenus(commands(), [{ label: 'File', items: ['new', '-', 'off'] }, { label: 'Window', items: ['window-minimize'] }, view()], 'Promo');
    await nm.build();
    const menu = api.appMenu as Node;
    const tops = (menu.items as Node[]).map((n) => n.text);
    expect(tops).toEqual(['Promo', 'File', 'Window', 'View']);
    expect(document.documentElement.classList.contains('has-native-menus')).toBe(true);
  });

  it('puts about and settings in the app menu and not again in their own menu', async () => {
    const nm = new NativeMenus(commands(), [{ label: 'File', items: ['about', 'settings', 'new'] }, view()], 'Promo');
    await nm.build();
    const file = find('submenu', 'File') as Node;
    const labels = (file.items as Node[]).filter((n) => n.kind === 'item').map((n) => n.text);
    expect(labels).toEqual(['New']);
    const app = find('submenu', 'Promo') as Node;
    expect((app.items as Node[]).filter((n) => n.kind === 'item').map((n) => n.text)).toEqual(['About', 'Settings']);
  });

  it('gives items their accelerator, enabled state and checked kind', async () => {
    const nm = new NativeMenus(commands(), [{ label: 'File', items: ['new', 'grid', 'off'] }], 'Promo');
    await nm.build();
    expect(find('item', 'New')?.accelerator).toBe('CmdOrCtrl+N');
    expect(find('item', 'New')?.enabled).toBe(true);
    expect(find('check', 'Grid')?.checked).toBe(true);
    expect(find('item', 'Off')?.enabled).toBe(false);
  });

  it('maps window commands to the predefined items', async () => {
    const nm = new NativeMenus(commands(), [{ label: 'Window', items: ['window-minimize'] }, view()], 'Promo');
    await nm.build();
    const win = find('submenu', 'Window') as Node;
    expect((win.items as Node[]).map((n) => n.item)).toEqual(['Minimize']);
  });

  it('inserts a separator only between kept items and not at the ends', async () => {
    const nm = new NativeMenus(commands(), [{ label: 'File', items: ['-', 'new', '-', '-', 'grid', '-'] }, view()], 'Promo');
    await nm.build();
    const file = find('submenu', 'File') as Node;
    expect((file.items as Node[]).map((n) => n.item ?? n.text)).toEqual(['New', 'Separator', 'Grid']);
  });

  it('leaves out a menu with no usable items and skips unknown commands', async () => {
    const nm = new NativeMenus(commands(), [{ label: 'Empty', items: ['ghost'] }, { label: 'File', items: ['ghost', 'new'] }, view()], 'Promo');
    await nm.build();
    const tops = ((api.appMenu as Node).items as Node[]).map((n) => n.text);
    expect(tops).toEqual(['Promo', 'File', 'View']);
  });

  it('marks the combos it owns so the window stops handling them', async () => {
    const c = commands();
    const nm = new NativeMenus(c, [{ label: 'File', items: ['new', 'weird'] }], 'Promo');
    await nm.build();
    expect(c.owned.has('Mod+N')).toBe(true);
    expect(c.owned.has('Mod+Enter')).toBe(false);
    expect(find('item', 'Weird')?.accelerator).toBeUndefined();
  });

  it('retries without the accelerator when the menu refuses it and does not own the combo', async () => {
    api.failAccelerator = true;
    const c = commands();
    const nm = new NativeMenus(c, [{ label: 'File', items: ['new'] }], 'Promo');
    await nm.build();
    expect(find('item', 'New')).toBeDefined();
    expect(find('item', 'New')?.accelerator).toBeUndefined();
    expect(c.owned.size).toBe(0);
  });

  it('falls back to window menus when the native api fails', async () => {
    api.failMenu = true;
    const c = commands();
    c.owned.add('Mod+N');
    const nm = new NativeMenus(c, [{ label: 'File', items: ['new'] }], 'Promo');
    await nm.build();
    expect(document.documentElement.classList.contains('has-native-menus')).toBe(false);
    expect(c.owned.size).toBe(0);
  });

  it('builds once more when asked again during a build', async () => {
    const nm = new NativeMenus(commands(), [{ label: 'File', items: ['new'] }], 'Promo');
    const first = nm.build();
    void nm.build();
    await first;
    await new Promise((r) => setTimeout(r, 20));
    expect(api.items.filter((n) => n.kind === 'submenu' && n.text === 'File')).toHaveLength(2);
  });

  it('refreshes enabled and checked state after the debounce', async () => {
    let on = false;
    const c = commands();
    c.add({ id: 'live', label: 'Live', run: noop, enabled: () => on, checked: () => on });
    const nm = new NativeMenus(c, [{ label: 'File', items: ['live'] }], 'Promo');
    await nm.build();
    const item = find('check', 'Live') as Node;
    vi.useFakeTimers();
    on = true;
    nm.refresh();
    nm.refresh();
    expect(item.setEnabled).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    expect(item.setEnabled).toHaveBeenCalledTimes(1);
    expect(item.setEnabled).toHaveBeenCalledWith(true);
    expect(item.setChecked).toHaveBeenCalledWith(true);
  });

  it('does nothing on refresh before a build', () => {
    vi.useFakeTimers();
    const nm = new NativeMenus(commands(), [{ label: 'File', items: ['new'] }], 'Promo');
    nm.refresh();
    expect(vi.getTimerCount()).toBe(0);
  });
});

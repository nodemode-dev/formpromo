import type { Commands } from './commands';
import { normalize } from './keys';
import { placePalette, type MenuDef } from './menu';

export const MENUS_IN_WINDOW_KEY = 'formpromo.menusInWindow';

export const isTauriMac = (): boolean => '__TAURI_INTERNALS__' in window && /Mac/.test(navigator.platform || navigator.userAgent);

export function menusInWindow(): boolean {
  try {
    return localStorage.getItem(MENUS_IN_WINDOW_KEY) === '1';
  } catch {
    return false;
  }
}

export function setMenusInWindow(on: boolean): void {
  try {
    if (on) localStorage.setItem(MENUS_IN_WINDOW_KEY, '1');
    else localStorage.removeItem(MENUS_IN_WINDOW_KEY);
  } catch {
    return;
  }
}

export const wantsNativeMenus = (): boolean => isTauriMac() && !menusInWindow();

export function accelerator(combo: string | undefined): string | null {
  if (!combo) return null;
  const out: string[] = [];
  for (const p of normalize(combo).split('+')) {
    if (p === 'Mod') out.push('CmdOrCtrl');
    else if (p === 'Ctrl' || p === 'Alt' || p === 'Shift') out.push(p);
    else if (/^[A-Z0-9]$/.test(p) || /^F([1-9]|1[0-2])$/.test(p) || p === ',') out.push(p);
    else return null;
  }
  return out.join('+');
}

const EDIT: Record<string, 'Undo' | 'Redo' | 'Cut' | 'Copy' | 'Paste' | 'SelectAll'> = { undo: 'Undo', redo: 'Redo', cut: 'Cut', copy: 'Copy', paste: 'Paste', 'select-all': 'SelectAll' };

type Api = typeof import('@tauri-apps/api/menu');
interface Live { id: string; item: { setEnabled(on: boolean): Promise<void>; setChecked?(on: boolean): Promise<void> } }

export class NativeMenus {
  private building = false;
  private again = false;
  private timer = 0;
  private live: Live[] = [];

  constructor(private readonly commands: Commands, private readonly menus: MenuDef[], private readonly appName: string) {
    placePalette(commands, menus);
    for (const ev of ['pointerup', 'keyup', 'focusin'] as const) window.addEventListener(ev, () => this.refresh());
  }

  async build(): Promise<void> {
    if (this.building) {
      this.again = true;
      return;
    }
    this.building = true;
    document.documentElement.classList.add('has-native-menus');
    try {
      const api: Api = await import('@tauri-apps/api/menu');
      const owned = new Set<string>();
      const live: Live[] = [];
      const sep = (): Promise<unknown> => api.PredefinedMenuItem.new({ item: 'Separator' });
      const make = async (id: string): Promise<unknown | null> => {
        if (EDIT[id]) return api.PredefinedMenuItem.new({ item: EDIT[id] });
        const c = this.commands.get(id);
        if (!c) return null;
        const acc = accelerator(c.keys?.[0]);
        const base = { text: c.label, enabled: this.commands.enabled(id), action: () => this.commands.run(id) };
        const checked = c.checked ? c.checked() : null;
        const one = async (opts: typeof base & { accelerator?: string }): Promise<Live['item']> => (checked === null ? api.MenuItem.new(opts) : api.CheckMenuItem.new({ ...opts, checked })) as Promise<Live['item']>;
        let item: Live['item'];
        try {
          item = await one(acc ? { ...base, accelerator: acc } : base);
          if (acc && c.keys?.[0]) owned.add(normalize(c.keys[0]));
        } catch {
          item = await one(base);
        }
        live.push({ id, item });
        return item;
      };
      const top: unknown[] = [
        await api.Submenu.new({
          text: this.appName,
          items: [
            (await make('about')) ?? (await sep()),
            await sep(),
            (await make('settings')) ?? (await sep()),
            await sep(),
            await api.PredefinedMenuItem.new({ item: 'Hide' }),
            await api.PredefinedMenuItem.new({ item: 'HideOthers' }),
            await api.PredefinedMenuItem.new({ item: 'ShowAll' }),
            await sep(),
            await api.PredefinedMenuItem.new({ item: 'Quit' }),
          ] as never[],
        }),
      ];
      for (const m of this.menus) {
        const items: unknown[] = [];
        let gap = false;
        for (const id of m.items) {
          if (id === '-') {
            gap = items.length > 0;
            continue;
          }
          if (id === 'settings' || id === 'about') continue;
          if (gap) {
            items.push(await sep());
            gap = false;
          }
          if (id === 'window-minimize') items.push(await api.PredefinedMenuItem.new({ item: 'Minimize' }));
          else if (id === 'window-zoom') items.push(await api.PredefinedMenuItem.new({ item: 'Maximize' }));
          else if (id === 'window-fullscreen') items.push(await api.PredefinedMenuItem.new({ item: 'Fullscreen' }));
          else {
            const made = await make(id);
            if (made) items.push(made);
          }
        }
        if (items.length) top.push(await api.Submenu.new({ text: m.label, items: items as never[] }));
      }
      const menu = await api.Menu.new({ items: top as never[] });
      await menu.setAsAppMenu();
      this.live = live;
      this.commands.owned.clear();
      for (const k of owned) this.commands.owned.add(k);
    } catch {
      document.documentElement.classList.remove('has-native-menus');
      this.commands.owned.clear();
    } finally {
      this.building = false;
      if (this.again) {
        this.again = false;
        void this.build();
      }
    }
  }

  refresh(): void {
    if (!this.live.length) return;
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      for (const { id, item } of this.live) {
        void item.setEnabled(this.commands.enabled(id)).catch(() => undefined);
        const c = this.commands.get(id);
        if (c?.checked && item.setChecked) void item.setChecked(c.checked()).catch(() => undefined);
      }
    }, 150);
  }
}

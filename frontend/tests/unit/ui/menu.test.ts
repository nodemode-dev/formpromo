import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Commands, PALETTE_ID } from '@src/ui/commands';
import { MenuBar, entriesOf, placePalette, type MenuDef } from '@src/ui/menu';
import type { Popup, PopupEntry, PopupItem } from '@src/ui/popup';

const noop = (): void => undefined;

function setup(): Commands {
  const c = new Commands();
  c.add(
    { id: 'new', label: 'New', keys: ['Mod+N'], run: noop },
    { id: 'open', label: 'Open', run: noop },
    { id: 'save', label: 'Save', keys: ['Mod+S', 'F5'], run: noop, enabled: () => false },
    { id: 'grid', label: 'Grid', run: noop, checked: () => true },
  );
  return c;
}

beforeEach(() => {
  document.body.innerHTML = '<div id="overlay-root"></div>';
});

describe('placePalette', () => {
  it('puts the palette and a separator at the top of the View menu', () => {
    const menus: MenuDef[] = [{ label: 'File', items: ['new'] }, { label: 'View', items: ['grid'] }];
    placePalette(setup(), menus);
    expect(menus[1].items).toEqual([PALETTE_ID, '-', 'grid']);
    expect(menus[0].items).toEqual(['new']);
  });

  it('falls back to the first menu that is not native only', () => {
    const menus: MenuDef[] = [{ label: 'App', items: [], nativeOnly: true }, { label: 'File', items: ['new'] }];
    placePalette(setup(), menus);
    expect(menus[1].items).toEqual([PALETTE_ID, '-', 'new']);
    expect(menus[0].items).toEqual([]);
  });

  it('does not add the palette twice', () => {
    const menus: MenuDef[] = [{ label: 'View', items: ['grid'] }];
    const c = setup();
    placePalette(c, menus);
    placePalette(c, menus);
    expect(menus[0].items.filter((i) => i === PALETTE_ID)).toHaveLength(1);
  });

  it('does nothing to the items when every menu is native only', () => {
    const menus: MenuDef[] = [{ label: 'App', items: ['new'], nativeOnly: true }];
    placePalette(setup(), menus);
    expect(menus[0].items).toEqual(['new']);
  });

  it('records which menu each command lives in and skips separators', () => {
    const c = setup();
    placePalette(c, [{ label: 'File', items: ['new', '-', 'open'] }, { label: 'View', items: ['grid'] }]);
    expect(c.groups.get('new')).toBe('File');
    expect(c.groups.get('open')).toBe('File');
    expect(c.groups.get('grid')).toBe('View');
    expect(c.groups.get('-')).toBeUndefined();
  });

  it('keeps the first menu a command was listed in', () => {
    const c = setup();
    placePalette(c, [{ label: 'File', items: ['new'] }, { label: 'View', items: ['new'] }]);
    expect(c.groups.get('new')).toBe('File');
  });
});

describe('entriesOf', () => {
  it('builds an entry per known command with label, key, enabled and checked', () => {
    const c = setup();
    const out = entriesOf(c, ['new', 'save', 'grid']) as PopupItem[];
    expect(out.map((e) => e.label)).toEqual(['New', 'Save', 'Grid']);
    expect(out[0].key).toMatch(/N$/);
    expect(out[0].enabled).toBe(true);
    expect(out[1].enabled).toBe(false);
    expect(out[1].key).toMatch(/S$/);
    expect(out[2].checked).toBe(true);
    expect(out[0].checked).toBeUndefined();
  });

  it('shows no key for a command without one', () => {
    const out = entriesOf(setup(), ['open']) as PopupItem[];
    expect(out[0].key).toBeUndefined();
  });

  it('skips ids that are not commands', () => {
    const out = entriesOf(setup(), ['new', 'ghost', 'open']);
    expect(out).toHaveLength(2);
  });

  it('collapses runs of separators and drops leading and trailing ones', () => {
    const out = entriesOf(setup(), ['-', '-', 'new', '-', '-', 'open', '-']);
    expect(out.map((e) => (e === '-' ? '-' : e.label))).toEqual(['New', '-', 'Open']);
  });

  it('collapses a separator left next to a missing command', () => {
    const out = entriesOf(setup(), ['new', '-', 'ghost', '-', 'open']);
    expect(out.map((e) => (e === '-' ? '-' : e.label))).toEqual(['New', '-', 'Open']);
  });

  it('gives an empty list when nothing resolves', () => {
    expect(entriesOf(setup(), ['-', 'ghost', '-'])).toEqual([]);
  });

  it('runs the command through the registry when an entry is chosen', () => {
    const c = new Commands();
    const run = vi.fn();
    const blocked = vi.fn();
    c.add({ id: 'go', label: 'Go', run }, { id: 'no', label: 'No', run: blocked, enabled: () => false });
    const out = entriesOf(c, ['go', 'no']) as PopupItem[];
    out[0].run?.();
    out[1].run?.();
    expect(run).toHaveBeenCalledTimes(1);
    expect(blocked).not.toHaveBeenCalled();
  });
});

describe('MenuBar', () => {
  function fakePopup(): { popup: Popup; shown: Array<{ anchor: HTMLElement; entries: PopupEntry[] }>; close: ReturnType<typeof vi.fn> } {
    const shown: Array<{ anchor: HTMLElement; entries: PopupEntry[] }> = [];
    const state = { onClose: null as (() => void) | null };
    const close = vi.fn(() => {
      const fn = state.onClose;
      fn?.();
    });
    const popup = {
      get onClose() {
        return state.onClose;
      },
      set onClose(v: (() => void) | null) {
        state.onClose = v;
      },
      close,
      below: (anchor: HTMLElement, entries: PopupEntry[]) => {
        shown.push({ anchor, entries });
      },
    } as unknown as Popup;
    return { popup, shown, close };
  }

  function pointer(type: string, button = 0): Event {
    const e = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(e, 'button', { value: button });
    return e;
  }

  function build(menus: MenuDef[]) {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const fp = fakePopup();
    const bar = new MenuBar(host, setup(), menus, fp.popup);
    return { host, bar, ...fp, buttons: () => Array.from(host.querySelectorAll<HTMLButtonElement>('.cv-menu-btn')) };
  }

  const MENUS: MenuDef[] = [
    { label: 'File', items: ['new', 'open'] },
    { label: 'App', items: ['new'], nativeOnly: true },
    { label: 'View', items: ['grid'] },
  ];

  it('makes a button for each window menu and none for native only menus', () => {
    const { buttons } = build(MENUS.map((m) => ({ ...m, items: [...m.items] })));
    expect(buttons().map((b) => b.textContent)).toEqual(['File', 'View']);
  });

  it('opens a menu on a primary press and marks its button open', () => {
    const { buttons, shown } = build(MENUS.map((m) => ({ ...m, items: [...m.items] })));
    buttons()[0].dispatchEvent(pointer('pointerdown'));
    expect(shown).toHaveLength(1);
    expect(shown[0].anchor).toBe(buttons()[0]);
    expect(buttons()[0].classList.contains('is-open')).toBe(true);
    expect((shown[0].entries as PopupItem[]).map((e) => e.label)).toEqual(['New', 'Open']);
  });

  it('ignores a press with a button other than the primary', () => {
    const { buttons, shown } = build(MENUS.map((m) => ({ ...m, items: [...m.items] })));
    buttons()[0].dispatchEvent(pointer('pointerdown', 2));
    expect(shown).toHaveLength(0);
  });

  it('closes the open menu when its button is pressed again', () => {
    const { buttons, shown, close } = build(MENUS.map((m) => ({ ...m, items: [...m.items] })));
    buttons()[0].dispatchEvent(pointer('pointerdown'));
    buttons()[0].dispatchEvent(pointer('pointerdown'));
    expect(shown).toHaveLength(1);
    expect(close).toHaveBeenCalled();
    expect(buttons()[0].classList.contains('is-open')).toBe(false);
  });

  it('switches to a neighbour on hover only while a menu is open', () => {
    const { buttons, shown } = build(MENUS.map((m) => ({ ...m, items: [...m.items] })));
    buttons()[1].dispatchEvent(pointer('pointerenter'));
    expect(shown).toHaveLength(0);
    buttons()[0].dispatchEvent(pointer('pointerdown'));
    buttons()[1].dispatchEvent(pointer('pointerenter'));
    expect(shown).toHaveLength(2);
    expect(buttons()[0].classList.contains('is-open')).toBe(false);
    expect(buttons()[1].classList.contains('is-open')).toBe(true);
  });

  it('opens from the keyboard with Enter, Space and ArrowDown only', () => {
    const { buttons, shown } = build(MENUS.map((m) => ({ ...m, items: [...m.items] })));
    for (const key of ['Enter', ' ', 'ArrowDown']) buttons()[0].dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    buttons()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
    expect(shown).toHaveLength(3);
  });

  it('close does nothing when no menu is open', () => {
    const { bar, close } = build(MENUS.map((m) => ({ ...m, items: [...m.items] })));
    bar.close();
    expect(close).not.toHaveBeenCalled();
  });

  it('close shuts the popup and clears the open mark', () => {
    const { bar, buttons } = build(MENUS.map((m) => ({ ...m, items: [...m.items] })));
    buttons()[1].dispatchEvent(pointer('pointerdown'));
    bar.close();
    expect(buttons()[1].classList.contains('is-open')).toBe(false);
  });
});

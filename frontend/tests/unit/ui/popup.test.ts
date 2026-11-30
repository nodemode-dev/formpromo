import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Popup, type PopupEntry } from '@src/ui/popup';

const panel = (): HTMLElement => document.querySelector('#overlay-root .menu') as HTMLElement;
const rows = (): HTMLButtonElement[] => Array.from(panel().querySelectorAll<HTMLButtonElement>('.menu-item'));
const labels = (): string[] => rows().map((r) => r.querySelector('.mi-label')?.textContent ?? '');
const press = (target: Element, type = 'pointerdown'): void => void target.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
const keydown = (key: string): KeyboardEvent => {
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  panel().dispatchEvent(e);
  return e;
};
const size = (w: number, h: number): void => {
  Object.defineProperty(panel(), 'offsetWidth', { value: w, configurable: true });
  Object.defineProperty(panel(), 'offsetHeight', { value: h, configurable: true });
};

let popup: Popup;
let anchor: HTMLButtonElement;

beforeEach(() => {
  document.body.innerHTML = '<div id="overlay-root"></div><button id="anchor">Menu</button>';
  anchor = document.getElementById('anchor') as HTMLButtonElement;
  popup = new Popup();
});

afterEach(() => {
  popup.close();
  document.body.innerHTML = '';
});

describe('opening', () => {
  it('starts closed and opens with the entries', () => {
    expect(popup.isOpen).toBe(false);
    popup.openAt(10, 10, [{ label: 'Open' }, { label: 'Save' }]);
    expect(popup.isOpen).toBe(true);
    expect(panel().hidden).toBe(false);
    expect(labels()).toEqual(['Open', 'Save']);
  });

  it('renders a separator for a dash entry', () => {
    popup.openAt(0, 0, [{ label: 'A' }, '-', { label: 'B' }]);
    expect(panel().querySelectorAll('.menu-sep')).toHaveLength(1);
    expect(labels()).toEqual(['A', 'B']);
    expect(panel().querySelector('.menu-list')!.children[1].classList.contains('menu-sep')).toBe(true);
  });

  it('shows the key in preference to the hint', () => {
    popup.openAt(0, 0, [{ label: 'A', key: 'Ctrl+A', hint: 'hint' }, { label: 'B', hint: 'only hint' }, { label: 'C' }]);
    expect(rows().map((r) => r.querySelector('.mi-keys')?.textContent)).toEqual(['Ctrl+A', 'only hint', '']);
  });

  it('disables only entries with enabled set to false and marks checked ones', () => {
    popup.openAt(0, 0, [{ label: 'A', enabled: false }, { label: 'B', enabled: true }, { label: 'C', checked: true }, { label: 'D' }]);
    expect(rows().map((r) => r.disabled)).toEqual([true, false, false, false]);
    expect(rows().map((r) => r.classList.contains('is-checked'))).toEqual([false, false, true, false]);
  });

  it('replaces the entries when opened again', () => {
    popup.openAt(0, 0, [{ label: 'A' }, { label: 'B' }, { label: 'C' }]);
    popup.close();
    popup.openAt(0, 0, [{ label: 'X' }]);
    expect(labels()).toEqual(['X']);
  });

  it('updates the checked state of an entry kept between openings', () => {
    popup.openAt(0, 0, [{ label: 'A', checked: true }]);
    popup.close();
    popup.openAt(0, 0, [{ label: 'A', checked: false }]);
    expect(rows()[0].classList.contains('is-checked')).toBe(false);
  });

  it('moves focus into the menu', () => {
    popup.openAt(0, 0, [{ label: 'A' }]);
    expect(document.activeElement).toBe(panel());
  });
});

describe('position', () => {
  it('puts the menu at the point when it fits', () => {
    size(200, 100);
    popup.openAt(50, 60, [{ label: 'A' }]);
    expect([panel().style.left, panel().style.top]).toEqual(['50px', '60px']);
  });

  it('flips to the left of the point when it would overflow the right edge', () => {
    size(200, 100);
    const x = window.innerWidth - 50;
    popup.openAt(x, 60, [{ label: 'A' }]);
    expect(panel().style.left).toBe(`${x - 200}px`);
  });

  it('flips above the point when it would overflow the bottom edge', () => {
    size(200, 100);
    const y = window.innerHeight - 30;
    popup.openAt(50, y, [{ label: 'A' }]);
    expect(panel().style.top).toBe(`${y - 100}px`);
  });

  it('keeps four pixels from the edges', () => {
    size(200, 100);
    popup.openAt(-500, -500, [{ label: 'A' }]);
    expect([panel().style.left, panel().style.top]).toEqual(['4px', '4px']);
    popup.close();
    popup.openAt(5000, 5000, [{ label: 'A' }]);
    expect(panel().style.left).toBe(`${window.innerWidth - 200 - 4}px`);
    expect(panel().style.top).toBe(`${window.innerHeight - 100 - 4}px`);
  });

  it('is visible after placement', () => {
    popup.openAt(0, 0, [{ label: 'A' }]);
    expect(panel().style.visibility).toBe('');
  });

  it('below sets a minimum width from the argument or the anchor and opens under it', () => {
    vi.spyOn(anchor, 'getBoundingClientRect').mockReturnValue({ left: 30, right: 130, top: 10, bottom: 40, width: 100, height: 30, x: 30, y: 10, toJSON: () => ({}) });
    popup.below(anchor, [{ label: 'A' }]);
    expect(panel().style.minWidth).toBe('100px');
    expect([panel().style.left, panel().style.top]).toEqual(['30px', '44px']);
    popup.close();
    popup.below(anchor, [{ label: 'A' }], 240);
    expect(panel().style.minWidth).toBe('240px');
  });
});

describe('choosing', () => {
  it('closes and then runs the entry', () => {
    const order: string[] = [];
    popup.onClose = () => order.push('close');
    popup.openAt(0, 0, [{ label: 'Go', run: () => order.push('run') }]);
    rows()[0].click();
    expect(order).toEqual(['close', 'run']);
    expect(popup.isOpen).toBe(false);
  });

  it('closes quietly for an entry without an action', () => {
    popup.openAt(0, 0, [{ label: 'Nothing' }]);
    rows()[0].click();
    expect(popup.isOpen).toBe(false);
  });

  it('runs the action of the latest entries after a reopen', () => {
    const first = vi.fn();
    const second = vi.fn();
    popup.openAt(0, 0, [{ label: 'Go', run: first }]);
    popup.close();
    popup.openAt(0, 0, [{ label: 'Go', run: second }]);
    rows()[0].click();
    expect(second).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
  });
});

describe('closing', () => {
  it('calls onClose once and only when it was open', () => {
    const onClose = vi.fn();
    popup.onClose = onClose;
    popup.close();
    expect(onClose).not.toHaveBeenCalled();
    popup.openAt(0, 0, [{ label: 'A' }]);
    popup.close();
    popup.close();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on a press outside the menu and stays open on a press inside', () => {
    popup.openAt(0, 0, [{ label: 'A' }]);
    press(rows()[0]);
    expect(popup.isOpen).toBe(true);
    press(document.body);
    expect(popup.isOpen).toBe(false);
  });

  it('closes on window blur, resize and when a dialog opens', () => {
    for (const fire of [() => window.dispatchEvent(new Event('blur')), () => window.dispatchEvent(new Event('resize')), () => document.dispatchEvent(new CustomEvent('formpromo:dialog-open'))]) {
      popup.openAt(0, 0, [{ label: 'A' }]);
      fire();
      expect(popup.isOpen).toBe(false);
    }
  });

  it('closes on Escape', () => {
    popup.openAt(0, 0, [{ label: 'A' }]);
    const e = keydown('Escape');
    expect(popup.isOpen).toBe(false);
    expect(e.defaultPrevented).toBe(true);
  });

  it('swallows the click that follows a press on the anchor and closes', () => {
    popup.openAt(0, 0, [{ label: 'A' }], anchor);
    const reached = vi.fn();
    anchor.addEventListener('click', reached);
    press(anchor);
    expect(popup.isOpen).toBe(true);
    press(anchor, 'click');
    expect(popup.isOpen).toBe(false);
    expect(reached).not.toHaveBeenCalled();
  });

  it('lets a click on the anchor through when the press did not start on it', () => {
    popup.openAt(0, 0, [{ label: 'A' }], anchor);
    const reached = vi.fn();
    anchor.addEventListener('click', reached);
    press(anchor, 'click');
    expect(reached).toHaveBeenCalledTimes(1);
    expect(popup.isOpen).toBe(true);
  });

  it('forgets the anchor once closed so a later press elsewhere is ordinary', () => {
    popup.openAt(0, 0, [{ label: 'A' }], anchor);
    popup.close();
    popup.openAt(0, 0, [{ label: 'A' }]);
    press(anchor);
    expect(popup.isOpen).toBe(false);
  });
});

describe('keyboard', () => {
  const entries: PopupEntry[] = [{ label: 'A' }, { label: 'B', enabled: false }, { label: 'C' }, '-', { label: 'D' }];

  it('moves down through the enabled entries and wraps', () => {
    popup.openAt(0, 0, entries);
    const seen: string[] = [];
    for (let i = 0; i < 4; i += 1) {
      keydown('ArrowDown');
      seen.push(document.activeElement?.querySelector('.mi-label')?.textContent ?? '');
    }
    expect(seen).toEqual(['A', 'C', 'D', 'A']);
  });

  it('starts from the last entry going up and wraps to the end', () => {
    popup.openAt(0, 0, entries);
    const seen: string[] = [];
    for (let i = 0; i < 4; i += 1) {
      keydown('ArrowUp');
      seen.push(document.activeElement?.querySelector('.mi-label')?.textContent ?? '');
    }
    expect(seen).toEqual(['D', 'C', 'A', 'D']);
  });

  it('prevents the default scroll for arrow keys', () => {
    popup.openAt(0, 0, entries);
    expect(keydown('ArrowDown').defaultPrevented).toBe(true);
  });

  it('does not move focus when every entry is disabled', () => {
    popup.openAt(0, 0, [{ label: 'A', enabled: false }]);
    keydown('ArrowDown');
    expect(document.activeElement).toBe(panel());
  });

  it('closes on Escape even when every entry is disabled', () => {
    popup.openAt(0, 0, [{ label: 'A', enabled: false }, { label: 'B', enabled: false }]);
    const e = keydown('Escape');
    expect(popup.isOpen).toBe(false);
    expect(e.defaultPrevented).toBe(true);
  });

  it('starts again from the top after reopening', () => {
    popup.openAt(0, 0, entries);
    keydown('ArrowDown');
    keydown('ArrowDown');
    popup.close();
    popup.openAt(0, 0, entries);
    keydown('ArrowDown');
    expect(document.activeElement?.querySelector('.mi-label')?.textContent).toBe('A');
  });
});

describe('context menu', () => {
  it('suppresses the browser context menu over the popup', () => {
    popup.openAt(0, 0, [{ label: 'A' }]);
    const e = new Event('contextmenu', { bubbles: true, cancelable: true });
    panel().dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
  });
});

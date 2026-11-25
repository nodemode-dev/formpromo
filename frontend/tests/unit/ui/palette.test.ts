import { beforeEach, describe, expect, it, vi } from 'vitest';

async function load() {
  vi.resetModules();
  Object.defineProperty(navigator, 'platform', { value: 'Win32', configurable: true });
  const commands = await import('@src/ui/commands');
  const dialogs = await import('@src/ui/dialogs');
  const menu = await import('@src/ui/menu');
  return { ...commands, dialogs, menu };
}

const noop = (): void => undefined;
const scrim = (): HTMLElement => document.querySelector('.palette-scrim') as HTMLElement;
const input = (): HTMLInputElement => document.querySelector('.palette-input') as HTMLInputElement;
const labels = (): string[] => Array.from(document.querySelectorAll('.palette-label')).map((n) => n.textContent ?? '');
const picked = (): string | null => document.querySelector('.palette-item.is-picked .palette-label')?.textContent ?? null;

function type(text: string): void {
  input().value = text;
  input().dispatchEvent(new Event('input'));
}

function key(k: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const ev = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });
  input().dispatchEvent(ev);
  return ev;
}

beforeEach(() => {
  document.body.innerHTML = '<div id="overlay-root"></div>';
});

async function fixture() {
  const m = await load();
  const c = new m.Commands();
  const ran: string[] = [];
  const add = (id: string, label: string, extra: Partial<import('@src/ui/commands').Command> = {}): void => c.add({ id, label, run: () => void ran.push(id), ...extra });
  add('new-kit', 'New kit...', { keys: ['Mod+N'] });
  add('open-kit', 'Open kit');
  add('save', 'Save', { enabled: () => false, keys: ['Mod+S'] });
  add('grid', 'Show grid', { checked: () => true });
  add('export-film', 'Export film');
  m.menu.placePalette(c, [{ label: 'File', items: ['new-kit', 'open-kit', 'save'] }, { label: 'View', items: ['grid', 'export-film'] }]);
  return { ...m, c, ran };
}

describe('opening and closing', () => {
  it('opens from the palette command and lists every other command in order', async () => {
    const { c, PALETTE_ID } = await fixture();
    c.run(PALETTE_ID);
    expect(scrim().hidden).toBe(false);
    expect(labels()).toEqual(['New kit', 'Open kit', 'Save', 'Show grid', 'Export film']);
    expect(document.querySelector('.palette-count')?.textContent).toBe('5 of 5');
  });

  it('strips the trailing dots from labels but not from the middle', async () => {
    const { c, PALETTE_ID } = await fixture();
    c.add({ id: 'dots', label: 'Wait... then go...', run: noop });
    c.run(PALETTE_ID);
    expect(labels()).toContain('Wait... then go');
  });

  it('shows the menu name and key hint of each command', async () => {
    const { c, PALETTE_ID } = await fixture();
    c.run(PALETTE_ID);
    const row = document.querySelector('.palette-item') as HTMLElement;
    expect(row.querySelector('.palette-group')?.textContent).toBe('File');
    expect(row.querySelector('.palette-keys')?.textContent).toBe('Ctrl+N');
  });

  it('marks disabled and checked rows', async () => {
    const { c, PALETTE_ID } = await fixture();
    c.run(PALETTE_ID);
    const rows = Array.from(document.querySelectorAll('.palette-item'));
    expect(rows[2].classList.contains('is-disabled')).toBe(true);
    expect(rows[2].getAttribute('aria-disabled')).toBe('true');
    expect(rows[3].classList.contains('is-checked')).toBe(true);
    expect(rows[3].getAttribute('aria-checked')).toBe('true');
    expect(rows[0].hasAttribute('aria-checked')).toBe(false);
  });

  it('takes an overlay layer while open and releases it on Escape', async () => {
    const { c, PALETTE_ID, dialogs } = await fixture();
    c.run(PALETTE_ID);
    expect(dialogs.anyDialogOpen()).toBe(true);
    const ev = key('Escape');
    expect(ev.defaultPrevented).toBe(true);
    expect(scrim().hidden).toBe(true);
    expect(dialogs.anyDialogOpen()).toBe(false);
  });

  it('does not open while another dialog is open', async () => {
    const { c, PALETTE_ID, dialogs } = await fixture();
    const layer = dialogs.overlayLayer();
    c.run(PALETTE_ID);
    expect(document.querySelector('.palette-scrim')).toBeNull();
    layer.release();
  });

  it('closes when the backdrop is pressed but not when the box is', async () => {
    const { c, PALETTE_ID } = await fixture();
    c.run(PALETTE_ID);
    (document.querySelector('.palette') as HTMLElement).dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }));
    expect(scrim().hidden).toBe(false);
    scrim().dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(scrim().hidden).toBe(true);
  });

  it('closes with the same key that opened it', async () => {
    const { c, PALETTE_ID } = await fixture();
    c.run(PALETTE_ID);
    const ev = key('p', { code: 'KeyP', ctrlKey: true, shiftKey: true });
    expect(ev.defaultPrevented).toBe(true);
    expect(scrim().hidden).toBe(true);
  });

  it('reopens fresh with an empty query and first row picked', async () => {
    const { c, PALETTE_ID } = await fixture();
    c.run(PALETTE_ID);
    type('grid');
    key('Escape');
    c.run(PALETTE_ID);
    expect(input().value).toBe('');
    expect(labels()).toHaveLength(5);
    expect(picked()).toBe('New kit');
  });

  it('picks up commands added after it was first built', async () => {
    const { c, PALETTE_ID } = await fixture();
    c.run(PALETTE_ID);
    key('Escape');
    c.add({ id: 'late', label: 'Late arrival', run: noop });
    c.run(PALETTE_ID);
    expect(labels()).toContain('Late arrival');
  });
});

describe('search ranking', () => {
  it('ranks an exact label over a prefix over a word start over a substring', async () => {
    const m = await load();
    const c = new m.Commands();
    for (const [id, label] of [['a', 'Open file'], ['b', 'Reopen'], ['c', 'Quick open'], ['d', 'Open']]) c.add({ id, label, run: noop });
    c.run(m.PALETTE_ID);
    type('open');
    expect(labels()).toEqual(['Open', 'Open file', 'Quick open', 'Reopen']);
  });

  it('is case insensitive and ignores outer whitespace', async () => {
    const { c, PALETTE_ID } = await fixture();
    c.run(PALETTE_ID);
    type('  EXPORT ');
    expect(labels()).toEqual(['Export film']);
  });

  it('matches the command id when the label does not match', async () => {
    const m = await load();
    const c = new m.Commands();
    c.add({ id: 'kit-next', label: 'Continue', run: noop });
    c.run(m.PALETTE_ID);
    type('kit-next');
    expect(labels()).toEqual(['Continue']);
  });

  it('matches the menu name below label matches', async () => {
    const { c, PALETTE_ID } = await fixture();
    c.run(PALETTE_ID);
    type('view');
    expect(labels()).toEqual(['Show grid', 'Export film']);
  });

  it('matches several words spread over label and menu name', async () => {
    const { c, PALETTE_ID } = await fixture();
    c.run(PALETTE_ID);
    type('film view');
    expect(labels()).toEqual(['Export film']);
  });

  it('shows the empty note and a zero count when nothing matches', async () => {
    const { c, PALETTE_ID } = await fixture();
    c.run(PALETTE_ID);
    type('zzzz');
    expect(labels()).toEqual([]);
    expect((document.querySelector('.palette-empty') as HTMLElement).hidden).toBe(false);
    expect(document.querySelector('.palette-count')?.textContent).toBe('0 of 5');
  });

  it('keeps registration order among equal scores', async () => {
    const m = await load();
    const c = new m.Commands();
    for (const id of ['x1', 'x2', 'x3']) c.add({ id, label: `Thing ${id}`, run: noop });
    c.run(m.PALETTE_ID);
    type('thing');
    expect(labels()).toEqual(['Thing x1', 'Thing x2', 'Thing x3']);
  });

  it('puts the pick back on the first row after the query changes', async () => {
    const { c, PALETTE_ID } = await fixture();
    c.run(PALETTE_ID);
    key('ArrowDown');
    key('ArrowDown');
    expect(picked()).toBe('Save');
    type('kit');
    expect(picked()).toBe('New kit');
  });
});

describe('keyboard use', () => {
  it('moves the pick with the arrows and stops at both ends', async () => {
    const { c, PALETTE_ID } = await fixture();
    c.run(PALETTE_ID);
    key('ArrowUp');
    expect(picked()).toBe('New kit');
    key('ArrowDown');
    expect(picked()).toBe('Open kit');
    for (let i = 0; i < 10; i += 1) key('ArrowDown');
    expect(picked()).toBe('Export film');
  });

  it('jumps eight rows with the page keys, clamped', async () => {
    const m = await load();
    const c = new m.Commands();
    for (let i = 1; i <= 12; i += 1) c.add({ id: `c${String(i).padStart(2, '0')}`, label: `Item ${String(i).padStart(2, '0')}`, run: noop });
    c.run(m.PALETTE_ID);
    key('PageDown');
    expect(picked()).toBe('Item 09');
    key('PageDown');
    expect(picked()).toBe('Item 12');
    key('PageUp');
    expect(picked()).toBe('Item 04');
    key('PageUp');
    expect(picked()).toBe('Item 01');
  });

  it('exposes the picked row to assistive tech', async () => {
    const { c, PALETTE_ID } = await fixture();
    c.run(PALETTE_ID);
    key('ArrowDown');
    expect(input().getAttribute('aria-activedescendant')).toBe('palette-opt-open-kit');
    const rows = Array.from(document.querySelectorAll('.palette-item'));
    expect(rows.map((r) => r.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false', 'false', 'false']);
  });

  it('clears the active descendant when nothing matches', async () => {
    const { c, PALETTE_ID } = await fixture();
    c.run(PALETTE_ID);
    type('zzzz');
    expect(input().hasAttribute('aria-activedescendant')).toBe(false);
  });

  it('runs the picked command on Enter and closes first', async () => {
    const { c, PALETTE_ID, ran, dialogs } = await fixture();
    c.run(PALETTE_ID);
    key('ArrowDown');
    key('Enter');
    expect(ran).toEqual(['open-kit']);
    expect(scrim().hidden).toBe(true);
    expect(dialogs.anyDialogOpen()).toBe(false);
  });

  it('does not run a disabled command on Enter and stays open', async () => {
    const { c, PALETTE_ID, ran } = await fixture();
    c.run(PALETTE_ID);
    type('save');
    key('Enter');
    expect(ran).toEqual([]);
    expect(scrim().hidden).toBe(false);
  });

  it('does nothing on Enter when no row matches', async () => {
    const { c, PALETTE_ID, ran } = await fixture();
    c.run(PALETTE_ID);
    type('zzzz');
    key('Enter');
    expect(ran).toEqual([]);
    expect(scrim().hidden).toBe(false);
  });

  it('keeps Tab inside and does not let keys reach the page shortcuts', async () => {
    const { c, PALETTE_ID } = await fixture();
    c.run(PALETTE_ID);
    const outer = vi.fn();
    document.addEventListener('keydown', outer);
    const tab = key('Tab');
    key('a');
    document.removeEventListener('keydown', outer);
    expect(tab.defaultPrevented).toBe(true);
    expect(outer).not.toHaveBeenCalled();
  });

  it('runs the clicked row but not a disabled one', async () => {
    const { c, PALETTE_ID, ran } = await fixture();
    c.run(PALETTE_ID);
    const rows = Array.from(document.querySelectorAll<HTMLElement>('.palette-item'));
    rows[2].click();
    expect(ran).toEqual([]);
    rows[4].click();
    expect(ran).toEqual(['export-film']);
    expect(scrim().hidden).toBe(true);
  });

  it('picks a row on hover so Enter runs it', async () => {
    const { c, PALETTE_ID, ran } = await fixture();
    c.run(PALETTE_ID);
    const rows = Array.from(document.querySelectorAll<HTMLElement>('.palette-item'));
    rows[3].dispatchEvent(new Event('pointermove', { bubbles: true }));
    expect(picked()).toBe('Show grid');
    key('Enter');
    expect(ran).toEqual(['grid']);
  });

  it('restores focus to where it was before opening', async () => {
    const { c, PALETTE_ID } = await fixture();
    const before = document.createElement('button');
    document.body.appendChild(before);
    before.focus();
    c.run(PALETTE_ID);
    expect(document.activeElement).toBe(input());
    key('Escape');
    expect(document.activeElement).toBe(before);
  });
});

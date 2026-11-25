import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

async function load(platform = 'Win32') {
  vi.resetModules();
  Object.defineProperty(navigator, 'platform', { value: platform, configurable: true });
  const mod = await import('@src/ui/commands');
  const dialogs = await import('@src/ui/dialogs');
  return { ...mod, dialogs };
}

function press(cmds: { handleKey(e: KeyboardEvent): boolean }, init: KeyboardEventInit & { code: string }, target?: HTMLElement): { handled: boolean; prevented: boolean } {
  const host = target ?? document.body;
  let handled = false;
  const ev = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  const listener = (e: Event): void => {
    handled = cmds.handleKey(e as KeyboardEvent);
  };
  host.addEventListener('keydown', listener, { once: true });
  host.dispatchEvent(ev);
  return { handled, prevented: ev.defaultPrevented };
}

beforeEach(() => {
  document.body.innerHTML = '<div id="overlay-root"></div>';
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('Commands registry', () => {
  it('starts with only the command palette', async () => {
    const { Commands, PALETTE_ID } = await load();
    const c = new Commands();
    expect(c.list().map((x) => x.id)).toEqual([PALETTE_ID]);
  });

  it('lists commands in the order they were added', async () => {
    const { Commands } = await load();
    const c = new Commands();
    c.add({ id: 'a', label: 'A', run: () => undefined }, { id: 'b', label: 'B', run: () => undefined });
    expect(c.list().map((x) => x.id).slice(1)).toEqual(['a', 'b']);
  });

  it('replaces a command added again under the same id', async () => {
    const { Commands } = await load();
    const first = vi.fn();
    const second = vi.fn();
    const c = new Commands();
    c.add({ id: 'x', label: 'One', run: first });
    c.add({ id: 'x', label: 'Two', run: second });
    c.run('x');
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    expect(c.get('x')?.label).toBe('Two');
  });

  it('returns undefined for an unknown id', async () => {
    const { Commands } = await load();
    expect(new Commands().get('nope')).toBeUndefined();
  });

  it('treats a command with no enabled hook as enabled', async () => {
    const { Commands } = await load();
    const c = new Commands();
    c.add({ id: 'x', label: 'X', run: () => undefined });
    expect(c.enabled('x')).toBe(true);
  });

  it('reports an unknown command as not enabled', async () => {
    const { Commands } = await load();
    expect(new Commands().enabled('ghost')).toBe(false);
  });

  it('follows the enabled hook each time it is asked', async () => {
    const { Commands } = await load();
    let on = false;
    const c = new Commands();
    c.add({ id: 'x', label: 'X', run: () => undefined, enabled: () => on });
    expect(c.enabled('x')).toBe(false);
    on = true;
    expect(c.enabled('x')).toBe(true);
  });

  it('runs an enabled command and skips a disabled one', async () => {
    const { Commands } = await load();
    const on = vi.fn();
    const off = vi.fn();
    const c = new Commands();
    c.add({ id: 'on', label: 'On', run: on }, { id: 'off', label: 'Off', run: off, enabled: () => false });
    c.run('on');
    c.run('off');
    c.run('missing');
    expect(on).toHaveBeenCalledTimes(1);
    expect(off).not.toHaveBeenCalled();
  });

  it('puts Mod+K on the palette only on the Mac', async () => {
    const win = await load('Win32');
    expect(new win.Commands().get(win.PALETTE_ID)?.keys).toEqual(['Mod+Shift+P']);
    const mac = await load('MacIntel');
    expect(new mac.Commands().get(mac.PALETTE_ID)?.keys).toEqual(['Mod+Shift+P', 'Mod+K']);
  });

  it('disables the palette command while a dialog is open', async () => {
    const { Commands, PALETTE_ID, dialogs } = await load();
    const c = new Commands();
    expect(c.enabled(PALETTE_ID)).toBe(true);
    const layer = dialogs.overlayLayer();
    expect(c.enabled(PALETTE_ID)).toBe(false);
    layer.release();
    expect(c.enabled(PALETTE_ID)).toBe(true);
  });
});

describe('Commands key handling', () => {
  it('runs the command bound to a combo and prevents the default', async () => {
    const { Commands } = await load();
    const run = vi.fn();
    const c = new Commands();
    c.add({ id: 'save', label: 'Save', keys: ['Mod+S'], run });
    const r = press(c, { code: 'KeyS', ctrlKey: true });
    expect(r).toEqual({ handled: true, prevented: true });
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('matches a combo registered with a lower case key letter', async () => {
    const { Commands } = await load();
    const run = vi.fn();
    const c = new Commands();
    c.add({ id: 'save', label: 'Save', keys: ['Mod+s'], run });
    expect(press(c, { code: 'KeyS', ctrlKey: true }).handled).toBe(true);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('ignores a combo nothing is bound to', async () => {
    const { Commands } = await load();
    const c = new Commands();
    const r = press(c, { code: 'KeyQ', ctrlKey: true });
    expect(r).toEqual({ handled: false, prevented: false });
  });

  it('ignores keys that make no combo', async () => {
    const { Commands } = await load();
    const run = vi.fn();
    const c = new Commands();
    c.add({ id: 'x', label: 'X', keys: ['Mod+S'], run });
    expect(press(c, { code: 'Enter', ctrlKey: true }).handled).toBe(false);
    expect(run).not.toHaveBeenCalled();
  });

  it('still reports handled but does not run a disabled command', async () => {
    const { Commands } = await load();
    const run = vi.fn();
    const c = new Commands();
    c.add({ id: 'x', label: 'X', keys: ['Mod+S'], run, enabled: () => false });
    const r = press(c, { code: 'KeyS', ctrlKey: true });
    expect(r.handled).toBe(true);
    expect(run).not.toHaveBeenCalled();
  });

  it('lets a bare key through while typing in a field', async () => {
    const { Commands } = await load();
    const run = vi.fn();
    const c = new Commands();
    c.add({ id: 'x', label: 'X', keys: ['Alt+1'], run });
    const input = document.createElement('input');
    document.body.appendChild(input);
    const r = press(c, { code: 'Digit1', altKey: true }, input);
    expect(r).toEqual({ handled: false, prevented: false });
    expect(run).not.toHaveBeenCalled();
  });

  it('runs a Mod combo while typing in a field', async () => {
    const { Commands } = await load();
    const run = vi.fn();
    const c = new Commands();
    c.add({ id: 'x', label: 'X', keys: ['Mod+S'], run });
    const input = document.createElement('input');
    document.body.appendChild(input);
    expect(press(c, { code: 'KeyS', ctrlKey: true }, input).handled).toBe(true);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('runs a bare key in a field when the command is marked inFields', async () => {
    const { Commands } = await load();
    const run = vi.fn();
    const c = new Commands();
    c.add({ id: 'x', label: 'X', keys: ['F2'], run, inFields: true });
    const input = document.createElement('textarea');
    document.body.appendChild(input);
    expect(press(c, { code: 'F2' }, input).handled).toBe(true);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('leaves a combo to the native menu when it is owned', async () => {
    const { Commands } = await load();
    const run = vi.fn();
    const c = new Commands();
    c.add({ id: 'x', label: 'X', keys: ['Mod+S'], run });
    c.owned.add('Mod+S');
    const r = press(c, { code: 'KeyS', ctrlKey: true });
    expect(r).toEqual({ handled: false, prevented: false });
    expect(run).not.toHaveBeenCalled();
  });

  it('routes the last command added for a shared combo', async () => {
    const { Commands } = await load();
    const a = vi.fn();
    const b = vi.fn();
    const c = new Commands();
    c.add({ id: 'a', label: 'A', keys: ['Mod+J'], run: a });
    c.add({ id: 'b', label: 'B', keys: ['Mod+J'], run: b });
    press(c, { code: 'KeyJ', ctrlKey: true });
    expect(a).not.toHaveBeenCalled();
    expect(b).toHaveBeenCalledTimes(1);
  });

  it('opens the palette from its key and not while a dialog is open', async () => {
    const { Commands, dialogs } = await load();
    const c = new Commands();
    expect(press(c, { code: 'KeyP', ctrlKey: true, shiftKey: true }).handled).toBe(true);
    expect(dialogs.anyDialogOpen()).toBe(true);
    const palette = document.querySelector<HTMLElement>('.palette-scrim');
    expect(palette?.hidden).toBe(false);
    palette?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(dialogs.anyDialogOpen()).toBe(false);
  });
});

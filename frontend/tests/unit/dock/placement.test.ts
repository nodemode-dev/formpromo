import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { placementFor, type PlacementHooks } from '@src/dock/placement';

const SIZES = { minHeight: 140, maxHeightShare: 0.7, defaultHeight: 280, minWidth: 460, maxWidthShare: 0.6, defaultWidth: 460, keepWidth: 440 };
const KEY = 'test.dock';

const own = (over: Record<string, unknown> = {}, legacy?: unknown) =>
  placementFor({ placement: { mode: 'own', storage: { key: KEY, ...(legacy ? { legacy: legacy as never } : {}) }, sizes: { ...SIZES, ...over } as never, ...(over.canDockRight ? { canDockRight: over.canDockRight as () => boolean } : {}) } });

const hooks = (): PlacementHooks & { changed: ReturnType<typeof vi.fn>; resizing: ReturnType<typeof vi.fn>; settled: ReturnType<typeof vi.fn> } => ({ changed: vi.fn(), resizing: vi.fn(), settled: vi.fn() });

const view = (w: number, h: number): void => {
  Object.defineProperty(window, 'innerWidth', { value: w, configurable: true, writable: true });
  Object.defineProperty(window, 'innerHeight', { value: h, configurable: true, writable: true });
};

const attr = (n: string): string | null => document.documentElement.getAttribute(n);

const grip = (): HTMLElement => {
  const g = document.createElement('div');
  (g as unknown as { setPointerCapture: () => void }).setPointerCapture = () => undefined;
  document.body.append(g);
  return g;
};

const pointer = (type: string, init: { clientX?: number; clientY?: number; button?: number }): Event => {
  const e = new Event(type, { bubbles: true, cancelable: true });
  Object.assign(e, { clientX: 0, clientY: 0, button: 0, pointerId: 1, ...init });
  return e;
};

const added: Array<[string, EventListenerOrEventListenerObject]> = [];

beforeEach(() => {
  const real = window.addEventListener.bind(window);
  vi.spyOn(window, 'addEventListener').mockImplementation((type: string, fn: EventListenerOrEventListenerObject, opts?: boolean | AddEventListenerOptions) => {
    added.push([type, fn]);
    real(type, fn, opts);
  });
  localStorage.clear();
  view(1200, 1000);
  for (const a of ['data-ft-dock', 'data-ft-dock-side', 'data-ft-dock-h', 'data-ft-dock-w']) document.documentElement.removeAttribute(a);
  document.documentElement.removeAttribute('style');
});

afterEach(() => {
  for (const [type, fn] of added.splice(0)) window.removeEventListener(type, fn);
  document.body.innerHTML = '';
});

describe('own placement defaults and sizing', () => {
  it('starts closed at the bottom with the default sizes and writes them to the page', () => {
    const p = own();
    p.start(document.body, grip(), hooks());
    expect(p.isOpen()).toBe(false);
    expect(p.side()).toBe('bottom');
    expect(attr('data-ft-dock')).toBe('closed');
    expect(attr('data-ft-dock-side')).toBe('bottom');
    expect(attr('data-ft-dock-h')).toBe('280');
    expect(attr('data-ft-dock-w')).toBe('460');
    expect(document.documentElement.style.getPropertyValue('--ft-dock-size')).toBe('280px');
    expect(document.documentElement.style.getPropertyValue('--ft-dock-wsize')).toBe('460px');
  });

  it('open state shows in the page attribute and in isOpen', () => {
    const p = own();
    p.start(document.body, grip(), hooks());
    p.setOpen(true);
    expect(attr('data-ft-dock')).toBe('open');
    expect(p.isOpen()).toBe(true);
    p.setOpen(false);
    expect(attr('data-ft-dock')).toBe('closed');
    expect(p.isOpen()).toBe(false);
  });

  it('clamps a stored height to the share of the window and to the minimum', () => {
    localStorage.setItem(KEY, JSON.stringify({ h: 99999 }));
    const big = own();
    big.start(document.body, grip(), hooks());
    expect(attr('data-ft-dock-h')).toBe('700');
    localStorage.setItem(KEY, JSON.stringify({ h: 5 }));
    const small = own();
    small.start(document.body, grip(), hooks());
    expect(attr('data-ft-dock-h')).toBe('140');
  });

  it('clamps width so that the page keeps its reserved width', () => {
    view(1000, 800);
    localStorage.setItem(KEY, JSON.stringify({ w: 5000 }));
    const p = own();
    p.start(document.body, grip(), hooks());
    expect(attr('data-ft-dock-w')).toBe('560');
  });

  it('honours a maximum height supplied by the host', () => {
    localStorage.setItem(KEY, JSON.stringify({ h: 600 }));
    const p = own({ maxHeight: () => 300 });
    p.start(document.body, grip(), hooks());
    expect(attr('data-ft-dock-h')).toBe('300');
  });

  it('a window resize re-clamps sizes and reports a change only when something changed', () => {
    localStorage.setItem(KEY, JSON.stringify({ h: 600 }));
    const h = hooks();
    const p = own();
    p.start(document.body, grip(), h);
    expect(attr('data-ft-dock-h')).toBe('600');
    window.dispatchEvent(new Event('resize'));
    expect(h.changed).not.toHaveBeenCalled();
    view(1200, 500);
    window.dispatchEvent(new Event('resize'));
    expect(attr('data-ft-dock-h')).toBe('350');
    expect(h.changed).toHaveBeenCalledTimes(1);
  });
});

describe('own placement side', () => {
  it('uses the right side when stored and there is room', () => {
    localStorage.setItem(KEY, JSON.stringify({ side: 'right' }));
    const p = own();
    p.start(document.body, grip(), hooks());
    expect(p.side()).toBe('right');
    expect(p.canRight()).toBe(true);
    expect(attr('data-ft-dock-side')).toBe('right');
  });

  it('falls back to the bottom without room but remembers the stored side', () => {
    view(700, 800);
    localStorage.setItem(KEY, JSON.stringify({ side: 'right' }));
    const p = own();
    p.start(document.body, grip(), hooks());
    expect(p.canRight()).toBe(false);
    expect(p.side()).toBe('bottom');
    expect(p.storedSide()).toBe('right');
  });

  it('respects the host refusing the right side', () => {
    localStorage.setItem(KEY, JSON.stringify({ side: 'right' }));
    const p = own({ canDockRight: () => false });
    p.start(document.body, grip(), hooks());
    expect(p.canRight()).toBe(false);
    expect(p.side()).toBe('bottom');
  });

  it('setSide switches the page attribute', () => {
    const p = own();
    p.start(document.body, grip(), hooks());
    p.setSide('right');
    expect(attr('data-ft-dock-side')).toBe('right');
    p.setSide('bottom');
    expect(attr('data-ft-dock-side')).toBe('bottom');
  });

  it('allows the right side whenever no width limits are configured', () => {
    view(300, 800);
    const p = own({ keepWidth: undefined });
    p.start(document.body, grip(), hooks());
    expect(p.canRight()).toBe(true);
  });
});

describe('own placement memory', () => {
  it('keep stores the state and tab and savedTab returns it to a new instance', () => {
    const a = own();
    a.start(document.body, grip(), hooks());
    a.setSide('right');
    a.setOpen(true);
    a.keep('claude');
    const b = own();
    expect(b.savedTab()).toBe('claude');
    expect(b.storedSide()).toBe('right');
    expect(JSON.parse(localStorage.getItem(KEY) ?? '{}')).toMatchObject({ open: true, side: 'right', tab: 'claude' });
  });

  it('keep with no tab leaves the earlier tab in place', () => {
    const a = own();
    a.start(document.body, grip(), hooks());
    a.keep('shell');
    a.keep(null);
    expect(a.savedTab()).toBe('shell');
  });

  it('is not seen until marked and the flag survives later saves', () => {
    const a = own();
    a.start(document.body, grip(), hooks());
    expect(a.seen()).toBe(false);
    a.markSeen();
    expect(a.seen()).toBe(true);
    a.keep('shell');
    expect(own().seen()).toBe(true);
  });

  it('moves a legacy state to the new key on construction', () => {
    localStorage.setItem('old.dock', JSON.stringify({ open: true, side: 'right', h: 321 }));
    const p = own({}, ['old.dock']);
    expect(localStorage.getItem('old.dock')).toBeNull();
    expect(p.storedSide()).toBe('right');
    p.start(document.body, grip(), hooks());
    expect(attr('data-ft-dock-h')).toBe('321');
    expect(attr('data-ft-dock')).toBe('open');
  });

  it('prefers the page attribute over the stored open flag when it is set', () => {
    localStorage.setItem(KEY, JSON.stringify({ open: true }));
    document.documentElement.setAttribute('data-ft-dock', 'closed');
    const p = own();
    p.start(document.body, grip(), hooks());
    expect(p.isOpen()).toBe(false);
  });
});

describe('own placement drag', () => {
  it('dragging the grip upward makes the bottom dock taller and settles on release', () => {
    const h = hooks();
    const g = grip();
    const p = own();
    p.start(document.body, g, h);
    g.dispatchEvent(pointer('pointerdown', { clientY: 500 }));
    expect(g.classList.contains('is-dragging')).toBe(true);
    g.dispatchEvent(pointer('pointermove', { clientY: 400 }));
    expect(attr('data-ft-dock-h')).toBe('380');
    expect(h.resizing).toHaveBeenCalledTimes(1);
    g.dispatchEvent(pointer('pointermove', { clientY: 600 }));
    expect(attr('data-ft-dock-h')).toBe('180');
    g.dispatchEvent(pointer('pointerup', {}));
    expect(g.classList.contains('is-dragging')).toBe(false);
    expect(h.settled).toHaveBeenCalledTimes(1);
    g.dispatchEvent(pointer('pointermove', { clientY: 100 }));
    expect(attr('data-ft-dock-h')).toBe('180');
  });

  it('never drags below the minimum or above the maximum height', () => {
    const g = grip();
    const p = own();
    p.start(document.body, g, hooks());
    g.dispatchEvent(pointer('pointerdown', { clientY: 500 }));
    g.dispatchEvent(pointer('pointermove', { clientY: 5000 }));
    expect(attr('data-ft-dock-h')).toBe('140');
    g.dispatchEvent(pointer('pointermove', { clientY: -5000 }));
    expect(attr('data-ft-dock-h')).toBe('700');
  });

  it('dragging leftward widens a right side dock', () => {
    localStorage.setItem(KEY, JSON.stringify({ side: 'right' }));
    const g = grip();
    const p = own();
    p.start(document.body, g, hooks());
    g.dispatchEvent(pointer('pointerdown', { clientX: 800 }));
    g.dispatchEvent(pointer('pointermove', { clientX: 700 }));
    expect(attr('data-ft-dock-w')).toBe('560');
    expect(attr('data-ft-dock-h')).toBe('280');
  });

  it('ignores presses with a non primary button', () => {
    const g = grip();
    const p = own();
    p.start(document.body, g, hooks());
    g.dispatchEvent(pointer('pointerdown', { clientY: 500, button: 2 }));
    g.dispatchEvent(pointer('pointermove', { clientY: 300 }));
    expect(attr('data-ft-dock-h')).toBe('280');
    expect(g.classList.contains('is-dragging')).toBe(false);
  });

  it('a cancelled drag also settles', () => {
    const h = hooks();
    const g = grip();
    own().start(document.body, g, h);
    g.dispatchEvent(pointer('pointerdown', { clientY: 500 }));
    g.dispatchEvent(pointer('pointercancel', {}));
    expect(h.settled).toHaveBeenCalledTimes(1);
  });
});

describe('hosted placement', () => {
  const hosted = () => placementFor({ placement: { mode: 'hosted', request: () => undefined } });

  it('marks the root as hosted and is open only as the host says', () => {
    const p = hosted();
    const root = document.createElement('div');
    p.start(root);
    expect(root.classList.contains('is-hosted')).toBe(true);
    expect(p.hosted).toBe(true);
    expect(p.isOpen()).toBe(false);
    p.shown(true);
    expect(p.isOpen()).toBe(true);
    p.setOpen(false);
    expect(p.isOpen()).toBe(true);
    p.shown(false);
    expect(p.isOpen()).toBe(false);
  });

  it('always sits at the bottom and cannot move right', () => {
    const p = hosted();
    p.setSide('right');
    expect(p.side()).toBe('bottom');
    expect(p.storedSide()).toBe('bottom');
    expect(p.canRight()).toBe(false);
  });

  it('remembers the tab in memory only, never touches storage and counts as seen', () => {
    const p = hosted();
    p.keep('chat');
    p.keep(null);
    expect(p.savedTab()).toBe('chat');
    expect(p.seen()).toBe(true);
    p.markSeen();
    expect(localStorage.length).toBe(0);
  });
});

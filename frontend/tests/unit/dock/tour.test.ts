import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Tour, type TourStep } from '@src/dock/tour';

const adapter = {
  words: { app: 'AppName', noun: 'thing', example: 'e', lead: 'l' },
  t: (_k: string, e: string) => e,
  classes: { iconButton: 'i', button: 'b', primaryButton: 'p', input: 'in', select: 's', note: 'nt' },
};

const target = (id: string, rect: { left: number; top: number; width: number; height: number } | null): HTMLElement => {
  const n = document.createElement('button');
  n.id = id;
  const r = rect ?? { left: 0, top: 0, width: 0, height: 0 };
  n.getBoundingClientRect = () => ({ ...r, right: r.left + r.width, bottom: r.top + r.height, x: r.left, y: r.top, toJSON: () => ({}) }) as DOMRect;
  document.body.append(n);
  return n;
};

const view = (w: number, h: number): void => {
  Object.defineProperty(window, 'innerWidth', { value: w, configurable: true, writable: true });
  Object.defineProperty(window, 'innerHeight', { value: h, configurable: true, writable: true });
};

const step = (sel: string, extra: Partial<TourStep> = {}): TourStep => ({ target: sel, title: 'tourPanelTitle', body: 'tourPanelBody', ...extra });

const q = (sel: string): HTMLElement => document.querySelector(sel) as HTMLElement;

const move = (): string => q('.ft-tour-card').style.transform;

beforeEach(() => {
  view(1024, 768);
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('Tour start', () => {
  it('does not show and never calls done when no step has a visible target', () => {
    const tour = new Tour(adapter as never);
    const done = vi.fn();
    target('a', null);
    tour.start([step('#a'), step('#missing')], done);
    expect(tour.isRunning()).toBe(false);
    expect(done).not.toHaveBeenCalled();
    expect((document.querySelector('.ft-tour') as HTMLElement).hidden).toBe(true);
  });

  it('shows the first visible step and skips hidden ones before it', () => {
    target('a', null);
    target('b', { left: 100, top: 100, width: 100, height: 40 });
    const tour = new Tour(adapter as never);
    tour.start([step('#a', { cmd: 'nope' }), step('#b', { cmd: 'run me' })], vi.fn());
    expect(tour.isRunning()).toBe(true);
    expect((document.querySelector('.ft-tour') as HTMLElement).hidden).toBe(false);
    expect(q('.ft-tour-cmd-text').textContent).toBe('run me');
    expect(q('.ft-tour-cmd').hidden).toBe(false);
  });

  it('hides the command row for a step without a command', () => {
    target('a', { left: 10, top: 10, width: 50, height: 20 });
    const tour = new Tour(adapter as never);
    tour.start([step('#a')], vi.fn());
    expect(q('.ft-tour-cmd').hidden).toBe(true);
  });

  it('accepts an element as a target', () => {
    const el = target('a', { left: 10, top: 10, width: 50, height: 20 });
    const tour = new Tour(adapter as never);
    tour.start([{ target: el, title: 'tourPanelTitle', body: 'tourPanelBody' }], vi.fn());
    expect(tour.isRunning()).toBe(true);
  });

  it('ignores a target that is not attached to the page', () => {
    const el = document.createElement('div');
    el.getBoundingClientRect = () => ({ width: 10, height: 10, left: 0, top: 0, right: 10, bottom: 10 }) as DOMRect;
    const tour = new Tour(adapter as never);
    tour.start([{ target: el, title: 'tourPanelTitle', body: 'tourPanelBody' }], vi.fn());
    expect(tour.isRunning()).toBe(false);
  });
});

describe('Tour navigation', () => {
  const rect = { left: 100, top: 100, width: 100, height: 40 };
  const three = (): void => {
    target('a', rect);
    target('b', null);
    target('c', rect);
    target('d', rect);
  };
  const steps = [step('#a'), step('#b'), step('#c'), step('#d')];

  it('counts only visible steps and relabels the next button on the last one', () => {
    three();
    const tour = new Tour(adapter as never);
    tour.start(steps, vi.fn());
    expect(q('.ft-tour-count').textContent).toMatch(/1\D+3/);
    expect(q('.ft-tour-back').hidden).toBe(true);
    const nextLabel = q('.ft-tour-next').textContent;
    q('.ft-tour-next').click();
    expect(q('.ft-tour-count').textContent).toMatch(/2\D+3/);
    expect(q('.ft-tour-back').hidden).toBe(false);
    q('.ft-tour-next').click();
    expect(q('.ft-tour-count').textContent).toMatch(/3\D+3/);
    expect(q('.ft-tour-next').textContent).not.toBe(nextLabel);
  });

  it('going back returns to the previous visible step', () => {
    three();
    const tour = new Tour(adapter as never);
    tour.start(steps, vi.fn());
    q('.ft-tour-next').click();
    q('.ft-tour-back').click();
    expect(q('.ft-tour-count').textContent).toMatch(/1\D+3/);
  });

  it('finishing on the last step calls done once and hides the tour', () => {
    three();
    const tour = new Tour(adapter as never);
    const done = vi.fn();
    tour.start(steps, done);
    q('.ft-tour-next').click();
    q('.ft-tour-next').click();
    q('.ft-tour-next').click();
    expect(done).toHaveBeenCalledTimes(1);
    expect(tour.isRunning()).toBe(false);
    expect((document.querySelector('.ft-tour') as HTMLElement).hidden).toBe(true);
  });

  it('the close button counts as finishing', () => {
    three();
    const tour = new Tour(adapter as never);
    const done = vi.fn();
    tour.start(steps, done);
    q('.ft-tour-x').click();
    expect(done).toHaveBeenCalledTimes(1);
    expect(tour.isRunning()).toBe(false);
  });

  it('Escape ends the tour and is kept from the page', () => {
    three();
    const tour = new Tour(adapter as never);
    const done = vi.fn();
    const page = vi.fn();
    document.addEventListener('keydown', page);
    tour.start(steps, done);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(done).toHaveBeenCalledTimes(1);
    expect(tour.isRunning()).toBe(false);
    expect(page).not.toHaveBeenCalled();
    document.removeEventListener('keydown', page);
  });

  it('end without finishing does not call done and a stopped tour ignores further ends', () => {
    three();
    const tour = new Tour(adapter as never);
    const done = vi.fn();
    tour.start(steps, done);
    tour.end(false);
    tour.end(true);
    expect(done).not.toHaveBeenCalled();
    expect(tour.isRunning()).toBe(false);
  });

  it('stops listening for Escape and resize once ended', () => {
    three();
    const tour = new Tour(adapter as never);
    const done = vi.fn();
    tour.start(steps, done);
    tour.end(false);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    window.dispatchEvent(new Event('resize'));
    expect(done).not.toHaveBeenCalled();
  });

  it('starting again replaces a running tour without calling its done', () => {
    three();
    const tour = new Tour(adapter as never);
    const first = vi.fn();
    const second = vi.fn();
    tour.start(steps, first);
    tour.start([step('#c')], second);
    expect(first).not.toHaveBeenCalled();
    expect(q('.ft-tour-count').textContent).toMatch(/1\D+1/);
    q('.ft-tour-next').click();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('returns focus to what had it before the tour', () => {
    three();
    const outside = document.createElement('input');
    document.body.append(outside);
    outside.focus();
    const tour = new Tour(adapter as never);
    tour.start(steps, vi.fn());
    tour.end(true);
    expect(document.activeElement).toBe(outside);
  });

  it('ends when the shown target disappears and nothing else is visible', () => {
    const a = target('a', rect);
    const tour = new Tour(adapter as never);
    const done = vi.fn();
    tour.start([step('#a')], done);
    a.getBoundingClientRect = () => ({ width: 0, height: 0, left: 0, top: 0, right: 0, bottom: 0 }) as DOMRect;
    window.dispatchEvent(new Event('resize'));
    expect(tour.isRunning()).toBe(false);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('moves on to a later visible step when the shown target disappears', () => {
    const a = target('a', rect);
    target('c', { left: 300, top: 300, width: 50, height: 50 });
    const tour = new Tour(adapter as never);
    tour.start([step('#a'), step('#c')], vi.fn());
    a.getBoundingClientRect = () => ({ width: 0, height: 0, left: 0, top: 0, right: 0, bottom: 0 }) as DOMRect;
    window.dispatchEvent(new Event('resize'));
    expect(tour.isRunning()).toBe(true);
    expect(q('.ft-tour-count').textContent).toMatch(/1\D+1/);
  });
});

describe('Tour placement', () => {
  it('rings the target with a small margin and puts the card below it, clamped to the left edge', () => {
    target('a', { left: 100, top: 100, width: 100, height: 40 });
    new Tour(adapter as never).start([step('#a')], vi.fn());
    const ring = q('.ft-tour-ring');
    expect(ring.style.transform).toBe('translate(96px, 96px)');
    expect(ring.style.width).toBe('108px');
    expect(ring.style.height).toBe('48px');
    expect(move()).toBe('translate(8px, 156px)');
  });

  it('centres the card under a target that is wide enough to allow it', () => {
    target('a', { left: 500, top: 100, width: 100, height: 40 });
    new Tour(adapter as never).start([step('#a')], vi.fn());
    expect(move()).toBe('translate(390px, 156px)');
  });

  it('puts the card above a target near the bottom of the window', () => {
    target('a', { left: 500, top: 700, width: 100, height: 40 });
    new Tour(adapter as never).start([step('#a')], vi.fn());
    expect(move()).toBe('translate(390px, 524px)');
  });

  it('puts the card beside a target that spans the full height', () => {
    target('a', { left: 600, top: 0, width: 100, height: 768 });
    new Tour(adapter as never).start([step('#a')], vi.fn());
    expect(move()).toBe('translate(264px, 304px)');
  });

  it('keeps the ring inside the window for a target that overflows it', () => {
    target('a', { left: -50, top: -20, width: 2000, height: 2000 });
    new Tour(adapter as never).start([step('#a')], vi.fn());
    const ring = q('.ft-tour-ring');
    expect(ring.style.transform).toBe('translate(0px, 0px)');
    expect(ring.style.width).toBe('1024px');
    expect(ring.style.height).toBe('768px');
  });

  it('falls back to a clamped spot inside the target when no side has room', () => {
    target('a', { left: 0, top: 0, width: 1024, height: 768 });
    new Tour(adapter as never).start([step('#a')], vi.fn());
    expect(move()).toBe('translate(8px, 8px)');
  });

  it('follows the target when the window is resized', () => {
    const a = target('a', { left: 100, top: 100, width: 100, height: 40 });
    new Tour(adapter as never).start([step('#a')], vi.fn());
    a.getBoundingClientRect = () => ({ left: 100, top: 300, width: 100, height: 40, right: 200, bottom: 340 }) as DOMRect;
    window.dispatchEvent(new Event('resize'));
    expect(q('.ft-tour-ring').style.transform).toBe('translate(96px, 296px)');
  });
});

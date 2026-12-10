import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Emitter } from '@src/engine/events';
import type { ConsentAsk } from '@src/engine/types';
import { anyDialogOpen } from '@src/ui/dialogs';
import { mountConsent } from '@src/ui/consent';

const made: Array<{ set(next: ConsentAsk[]): void }> = [];

function fakeStore(asks: ConsentAsk[] = []) {
  const events = new Emitter<{ asks: ConsentAsk[] }>();
  const state = { asks };
  const answerConsent = vi.fn(async () => undefined);
  const handle = {
    store: { events, state, answerConsent } as never,
    state,
    answerConsent,
    set(next: ConsentAsk[]): void {
      state.asks = next;
      events.emit('asks', next);
    },
  };
  made.push(handle);
  return handle;
}

const scrim = (): HTMLElement => document.querySelector('.scrim') as HTMLElement;
const btn = (act: string): HTMLButtonElement => document.querySelector(`[data-act="${act}"]`) as HTMLButtonElement;
const text = (sel: string): string => document.querySelector(sel)?.textContent ?? '';

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = '<div id="overlay-root"></div>';
});

afterEach(() => {
  for (const h of made.splice(0)) h.set([]);
  vi.useRealTimers();
});

describe('consent dialog', () => {
  it('stays closed while no agent is asking', () => {
    const { store } = fakeStore();
    mountConsent(store);
    expect(scrim().hidden).toBe(true);
  });

  it('opens at once when a request is already waiting', () => {
    const { store } = fakeStore([{ id: 1, client: 'Agent One', tool: 'render_film' }]);
    mountConsent(store);
    expect(scrim().hidden).toBe(false);
    expect(anyDialogOpen()).toBe(true);
    expect(text('.consent-client')).toBe('Outside agent: Agent One');
    expect(text('.consent-tool')).toBe('wants to run render_film (the agent names itself)');
  });

  it('opens when a request arrives and closes when the queue empties', () => {
    const f = fakeStore();
    mountConsent(f.store);
    f.set([{ id: 1, client: 'A', tool: 't' }]);
    expect(scrim().hidden).toBe(false);
    f.set([]);
    expect(scrim().hidden).toBe(true);
    expect(anyDialogOpen()).toBe(false);
  });

  it('names an unnamed client generically', () => {
    const { store } = fakeStore([{ id: 1, client: '', tool: 't' }]);
    mountConsent(store);
    expect(text('.consent-client')).toBe('Outside agent: unnamed');
  });

  it('describes the action when detail differs from the tool name', () => {
    const { store } = fakeStore([{ id: 1, client: 'A', tool: 'delete_kit', detail: 'delete the kit acme' }]);
    mountConsent(store);
    expect(text('.consent-detail')).toBe('It wants to delete the kit acme.');
  });

  it('falls back to the not approved note when detail is missing or equals the tool', () => {
    const a = fakeStore([{ id: 1, client: 'A', tool: 'render' }]);
    mountConsent(a.store);
    const first = text('.consent-detail');
    document.body.innerHTML = '<div id="overlay-root"></div>';
    const b = fakeStore([{ id: 1, client: 'A', tool: 'render', detail: 'render' }]);
    mountConsent(b.store);
    expect(text('.consent-detail')).toBe(first);
    expect(first).not.toMatch(/^It wants to/);
  });

  it('shows a waiting count only when more than one request is queued', () => {
    const f = fakeStore([{ id: 1, client: 'A', tool: 't' }]);
    mountConsent(f.store);
    const count = document.querySelector('.consent-count') as HTMLElement;
    expect(count.hidden).toBe(true);
    f.set([{ id: 1, client: 'A', tool: 't' }, { id: 2, client: 'B', tool: 'u' }, { id: 3, client: 'C', tool: 'v' }]);
    expect(count.hidden).toBe(false);
    expect(count.textContent).toBe('3 waiting');
  });

  it('shows the oldest request first and moves on to the next', () => {
    const f = fakeStore([{ id: 1, client: 'First', tool: 't' }, { id: 2, client: 'Second', tool: 'u' }]);
    mountConsent(f.store);
    expect(text('.consent-client')).toBe('Outside agent: First');
    f.set([{ id: 2, client: 'Second', tool: 'u' }]);
    expect(text('.consent-client')).toBe('Outside agent: Second');
    expect(scrim().hidden).toBe(false);
  });

  it('hides the always choice for a call that asks every time', () => {
    const f = fakeStore([{ id: 1, client: 'A', tool: 't', always_asks: true }]);
    mountConsent(f.store);
    expect(btn('always').hidden).toBe(true);
    expect(btn('session')).toBeNull();
    expect(btn('once').hidden).toBe(false);
    expect(btn('decline').hidden).toBe(false);
    f.set([{ id: 2, client: 'A', tool: 't' }]);
    expect(btn('always').hidden).toBe(false);
  });

  it('shows the arguments in full', () => {
    const long = `{"text": "${'x'.repeat(4000)}END"}`;
    const f = fakeStore([{ id: 1, client: 'A', tool: 't', args: long }]);
    mountConsent(f.store);
    expect(text('.consent-args')).toBe(long);
    expect((document.querySelector('.consent-args') as HTMLElement).hidden).toBe(false);
  });

  it('answers decline as not allowed and not remembered', () => {
    const f = fakeStore([{ id: 7, client: 'A', tool: 't' }]);
    mountConsent(f.store);
    btn('decline').click();
    expect(f.answerConsent).toHaveBeenCalledWith(7, false, false);
  });

  it('answers once as allowed and not remembered', () => {
    const f = fakeStore([{ id: 7, client: 'A', tool: 't' }]);
    mountConsent(f.store);
    btn('once').click();
    expect(f.answerConsent).toHaveBeenCalledWith(7, true, false);
  });

  it('answers always as allowed and remembered for that tool', () => {
    const f = fakeStore([{ id: 7, client: 'A', tool: 't' }]);
    mountConsent(f.store);
    btn('always').click();
    expect(f.answerConsent).toHaveBeenCalledWith(7, true, 'always');
  });

  it('answers the request that is showing after the queue moved on', () => {
    const f = fakeStore([{ id: 1, client: 'A', tool: 't' }, { id: 2, client: 'B', tool: 'u' }]);
    mountConsent(f.store);
    f.set([{ id: 2, client: 'B', tool: 'u' }]);
    btn('once').click();
    expect(f.answerConsent).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    btn('once').click();
    expect(f.answerConsent).toHaveBeenCalledTimes(1);
    expect(f.answerConsent).toHaveBeenCalledWith(2, true, false);
  });

  it('holds its buttons for a second when a new question swaps in under the pointer', () => {
    const f = fakeStore([{ id: 1, client: 'A', tool: 't' }]);
    mountConsent(f.store);
    btn('decline').click();
    expect(f.answerConsent).toHaveBeenCalledWith(1, false, false);
    f.set([{ id: 2, client: 'B', tool: 'u' }]);
    expect(btn('decline').disabled).toBe(true);
    expect(btn('once').disabled).toBe(true);
    vi.advanceTimersByTime(999);
    expect(btn('once').disabled).toBe(true);
    vi.advanceTimersByTime(1);
    expect(btn('once').disabled).toBe(false);
  });

  it('cannot be dismissed with Escape or the backdrop', () => {
    const f = fakeStore([{ id: 1, client: 'A', tool: 't' }]);
    mountConsent(f.store);
    scrim().querySelector('.dialog')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    scrim().dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(scrim().hidden).toBe(false);
    expect(scrim().querySelector('[data-close]')).toBeNull();
    expect(f.answerConsent).not.toHaveBeenCalled();
  });

  it('is an alert dialog labelled by its title', () => {
    const f = fakeStore([{ id: 1, client: 'A', tool: 't' }]);
    mountConsent(f.store);
    const box = scrim().querySelector('.dialog') as HTMLElement;
    expect(box.getAttribute('role')).toBe('alertdialog');
    expect(box.getAttribute('aria-labelledby')).toBe('consent-title');
    expect(document.getElementById('consent-title')).not.toBeNull();
  });

  it('notes the hold off time for a normal request and the always ask rule otherwise', () => {
    const f = fakeStore([{ id: 1, client: 'A', tool: 't' }]);
    mountConsent(f.store);
    const normal = text('.consent-note');
    f.set([{ id: 2, client: 'A', tool: 't', always_asks: true }]);
    expect(text('.consent-note')).not.toBe(normal);
  });
});

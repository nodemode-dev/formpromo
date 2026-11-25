import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConsentChoice, ConsentRequest } from '@src/dock/adapter';
import { Consent } from '@src/dock/consent';
import { flush } from '../_support/PF01store';

const request = (id: string, extra: Partial<ConsentRequest> = {}): ConsentRequest => ({ id, agent: 'zed', what: 'rename a kit', offers: ['deny', 'once', 'always'], always: 'agent', ...extra });

function setup(opts: { changedOutside?: boolean; answer?: (id: string, c: ConsentChoice) => Promise<void> } = {}) {
  let add!: (r: ConsentRequest) => void;
  let withdraw!: (id: string) => void;
  const answer = vi.fn(opts.answer ?? (async () => undefined));
  const host = {
    words: { app: 'AppName', noun: 'thing', example: 'e', lead: 'l' },
    t: (_k: string, e: string) => e,
    classes: { iconButton: 'i', button: 'b', primaryButton: 'p', input: 'in', select: 's', note: 'nt' },
    consent: { subscribe: (a: typeof add, w: typeof withdraw) => { add = a; withdraw = w; }, answer },
    storedChoice: { get: async () => ({ value: 'ask' as const, changedOutside: opts.changedOutside === true }), set: async () => undefined },
  };
  const consent = new Consent(host as never);
  const changes: boolean[] = [];
  consent.onChange = (o) => changes.push(o);
  const dialog = (): HTMLDialogElement => document.querySelector('dialog.ft-consent') as HTMLDialogElement;
  const text = (sel: string): string => dialog().querySelector(sel)?.textContent ?? '';
  const shown = (sel: string): boolean => !(dialog().querySelector(sel) as HTMLElement).hidden;
  const click = (choice: string): void => (dialog().querySelector(`[data-choice="${choice}"]`) as HTMLButtonElement).click();
  return { consent, add: (r: ConsentRequest) => add(r), withdraw: (id: string) => withdraw(id), answer, changes, dialog, text, shown, click };
}

beforeEach(() => {
  vi.useRealTimers();
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('Consent display', () => {
  it('opens a modal for the first request and tells the host', async () => {
    const s = setup();
    s.add(request('1'));
    await flush();
    expect(s.dialog().open).toBe(true);
    expect(s.consent.isOpen()).toBe(true);
    expect(s.consent.waiting).toBe(1);
    expect(s.changes).toEqual([true]);
  });

  it('names the agent and the action in the text', async () => {
    const s = setup();
    s.add(request('1', { agent: 'zed', what: 'rename a kit' }));
    await flush();
    expect(s.text('.ft-consent-title')).toContain('zed');
    expect(s.text('.ft-consent-title')).toContain('AppName');
    expect(s.text('.ft-consent-what')).toContain('rename a kit');
  });

  it('uses the unnamed wording and always label when the agent has no name', async () => {
    const s = setup();
    s.add(request('1', { agent: '' }));
    await flush();
    expect(s.text('.ft-consent-title')).not.toContain('{');
    expect(s.text('.ft-consent-title')).not.toContain('zed');
    expect(s.text('.ft-consent-always')).toBe('Always allow this agent');
  });

  it('labels the always button by scope', async () => {
    const s = setup();
    s.add(request('1', { always: 'agent' }));
    await flush();
    expect(s.text('.ft-consent-always')).toContain('zed');
    s.add(request('2', { always: 'all' }));
    s.click('deny');
    await flush();
    expect(s.text('.ft-consent-always')).toBe('Always allow all outside agents');
  });

  it('shows only the offered choices', async () => {
    const s = setup();
    s.add(request('1', { offers: ['deny', 'once'] }));
    await flush();
    expect(s.shown('.ft-consent-deny')).toBe(true);
    expect(s.shown('.ft-consent-once')).toBe(true);
    expect(s.shown('.ft-consent-always')).toBe(false);
  });

  it('shows extra notes only when there are some and hides leftover note lines later', async () => {
    const s = setup();
    s.add(request('1', { notes: ['one', 'two'] }));
    await flush();
    expect(s.shown('.ft-consent-notes')).toBe(true);
    const lines = Array.from(s.dialog().querySelectorAll('.ft-consent-note')) as HTMLElement[];
    expect(lines.map((l) => l.textContent)).toEqual(['one', 'two']);
    s.add(request('2', { notes: ['only'] }));
    s.click('deny');
    await flush();
    const after = Array.from(s.dialog().querySelectorAll('.ft-consent-note')) as HTMLElement[];
    expect(after.filter((l) => !l.hidden).map((l) => l.textContent)).toEqual(['only']);
    expect(after[1]?.hidden).toBe(true);
  });

  it('hides the notes block when a request has none', async () => {
    const s = setup();
    s.add(request('1'));
    await flush();
    expect(s.shown('.ft-consent-notes')).toBe(false);
  });

  it('shows the changed outside notice only when the stored choice changed elsewhere', async () => {
    const a = setup({ changedOutside: true });
    a.add(request('1'));
    await flush();
    expect(a.shown('.ft-consent-notice')).toBe(true);
    document.body.innerHTML = '';
    const b = setup({ changedOutside: false });
    b.add(request('1'));
    await flush();
    expect(b.shown('.ft-consent-notice')).toBe(false);
  });

  it('counts the waiting requests and marks a single one', async () => {
    const s = setup();
    s.add(request('1'));
    await flush();
    expect(s.dialog().querySelector('.ft-consent-count')?.classList.contains('is-one')).toBe(true);
    s.add(request('2'));
    await flush();
    const count = s.text('.ft-consent-count');
    expect(count).toContain('1');
    expect(count).toContain('2');
    expect(s.dialog().querySelector('.ft-consent-count')?.classList.contains('is-one')).toBe(false);
  });

  it('ignores a request whose id is already waiting', async () => {
    const s = setup();
    s.add(request('1'));
    s.add(request('1'));
    await flush();
    expect(s.consent.waiting).toBe(1);
  });
});

describe('Consent answers', () => {
  it('sends the chosen answer for the first request and moves on to the next', async () => {
    const s = setup();
    s.add(request('1', { what: 'first' }));
    s.add(request('2', { what: 'second' }));
    await flush();
    s.click('once');
    await flush();
    expect(s.answer).toHaveBeenCalledWith('1', 'once');
    expect(s.consent.waiting).toBe(1);
    expect(s.text('.ft-consent-what')).toContain('second');
    expect(s.dialog().open).toBe(true);
  });

  it('closes the dialog and reports it after the last answer', async () => {
    const s = setup();
    s.add(request('1'));
    await flush();
    s.click('always');
    await flush();
    expect(s.answer).toHaveBeenCalledWith('1', 'always');
    expect(s.dialog().open).toBe(false);
    expect(s.changes).toEqual([true, false]);
    expect(s.consent.waiting).toBe(0);
  });

  it('refuses a choice the request did not offer', async () => {
    const s = setup();
    s.add(request('1', { offers: ['deny'] }));
    await flush();
    s.click('always');
    await flush();
    expect(s.answer).not.toHaveBeenCalled();
    expect(s.consent.waiting).toBe(1);
  });

  it('ignores a second click while an answer is in flight', async () => {
    let release!: () => void;
    const s = setup({ answer: () => new Promise<void>((r) => { release = r; }) });
    s.add(request('1'));
    s.add(request('2'));
    await flush();
    s.click('once');
    s.click('deny');
    await flush();
    expect(s.answer).toHaveBeenCalledTimes(1);
    release();
    await flush();
    expect(s.consent.waiting).toBe(1);
  });

  it('withdraw removes a waiting request and closes when none are left', async () => {
    const s = setup();
    s.add(request('1'));
    s.add(request('2'));
    await flush();
    s.withdraw('2');
    expect(s.consent.waiting).toBe(1);
    s.withdraw('missing');
    expect(s.consent.waiting).toBe(1);
    s.withdraw('1');
    await flush();
    expect(s.dialog().open).toBe(false);
    expect(s.answer).not.toHaveBeenCalled();
    expect(s.changes).toEqual([true, false]);
  });

  it('withdrawing the shown request shows the next one', async () => {
    const s = setup();
    s.add(request('1', { what: 'first' }));
    s.add(request('2', { what: 'second' }));
    await flush();
    s.withdraw('1');
    await flush();
    expect(s.text('.ft-consent-what')).toContain('second');
  });
});

describe('Consent escape', () => {
  const cancel = (s: ReturnType<typeof setup>): Event => {
    const e = new Event('cancel', { cancelable: true });
    s.dialog().dispatchEvent(e);
    return e;
  };

  it('is blocked from closing the dialog natively', async () => {
    const s = setup();
    s.add(request('1'));
    await flush();
    expect(cancel(s).defaultPrevented).toBe(true);
  });

  it('answers deny when the request says escape means deny', async () => {
    const s = setup();
    s.add(request('1', { escape: 'deny' }));
    await flush();
    cancel(s);
    await flush();
    expect(s.answer).toHaveBeenCalledWith('1', 'deny');
  });

  it('does not answer deny when deny is not offered', async () => {
    const s = setup();
    s.add(request('1', { escape: 'deny', offers: ['once'] }));
    await flush();
    cancel(s);
    await flush();
    expect(s.answer).not.toHaveBeenCalledWith('1', 'deny');
  });

  it('drops the request without answering when escape has no meaning', async () => {
    const s = setup();
    s.add(request('1'));
    s.add(request('2', { what: 'second' }));
    await flush();
    cancel(s);
    await flush();
    expect(s.answer).not.toHaveBeenCalled();
    expect(s.consent.waiting).toBe(1);
    expect(s.text('.ft-consent-what')).toContain('second');
  });
});

describe('Consent expiry', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('drops a request that is already expired when it arrives', async () => {
    const s = setup();
    s.add(request('1', { expires: 999_000 }));
    await vi.advanceTimersByTimeAsync(10);
    expect(s.consent.waiting).toBe(0);
    expect(document.querySelector('dialog')).toBeNull();
  });

  it('removes a request when its time passes and shows the next', async () => {
    const s = setup();
    s.add(request('1', { expires: 1_000_500, what: 'short lived' }));
    s.add(request('2', { what: 'durable' }));
    await vi.advanceTimersByTimeAsync(10);
    expect(s.text('.ft-consent-what')).toContain('short lived');
    await vi.advanceTimersByTimeAsync(600);
    expect(s.consent.waiting).toBe(1);
    expect(s.text('.ft-consent-what')).toContain('durable');
    expect(s.answer).not.toHaveBeenCalled();
  });

  it('closes the dialog when the only request expires', async () => {
    const s = setup();
    s.add(request('1', { expires: 1_000_200 }));
    await vi.advanceTimersByTimeAsync(10);
    expect(s.dialog().open).toBe(true);
    await vi.advanceTimersByTimeAsync(400);
    expect(s.dialog().open).toBe(false);
  });
});

describe('Consent keyboard', () => {
  it('keeps key presses inside the dialog from reaching the page while it is open', async () => {
    const s = setup();
    const page = vi.fn();
    document.addEventListener('keydown', page);
    s.add(request('1'));
    await flush();
    s.dialog().dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, code: 'KeyA' }));
    expect(page).not.toHaveBeenCalled();
    s.click('deny');
    await flush();
    const other = document.createElement('div');
    document.body.append(other);
    other.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, code: 'KeyA' }));
    expect(page).toHaveBeenCalledTimes(1);
    document.removeEventListener('keydown', page);
  });
});

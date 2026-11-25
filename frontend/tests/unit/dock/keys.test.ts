import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chordLabel, contain, isChord, keeps, leaves, onMac, ownsEvent } from '@src/dock/keys';

const key = (init: KeyboardEventInit & { code: string }, type = 'keydown'): KeyboardEvent => new KeyboardEvent(type, { bubbles: true, cancelable: true, ...init });

const setPlatform = (platform: string): void => {
  vi.stubGlobal('navigator', { platform, userAgent: platform });
};

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('onMac', () => {
  it('detects Apple platforms from the platform string', () => {
    setPlatform('MacIntel');
    expect(onMac()).toBe(true);
    setPlatform('iPhone');
    expect(onMac()).toBe(true);
    setPlatform('Win32');
    expect(onMac()).toBe(false);
  });

  it('falls back to the user agent when the platform is empty', () => {
    vi.stubGlobal('navigator', { platform: '', userAgent: 'Mozilla (Macintosh; Intel Mac OS X)' });
    expect(onMac()).toBe(true);
  });
});

describe('default chord', () => {
  it('is Ctrl+J off Apple and Cmd+J on Apple', () => {
    setPlatform('Linux x86_64');
    expect(isChord({}, key({ code: 'KeyJ', ctrlKey: true }))).toBe(true);
    expect(isChord({}, key({ code: 'KeyJ', metaKey: true }))).toBe(false);
    setPlatform('MacIntel');
    expect(isChord({}, key({ code: 'KeyJ', metaKey: true }))).toBe(true);
    expect(isChord({}, key({ code: 'KeyJ', ctrlKey: true }))).toBe(false);
  });

  it('rejects other keys, shift and alt', () => {
    setPlatform('Linux x86_64');
    expect(isChord({}, key({ code: 'KeyK', ctrlKey: true }))).toBe(false);
    expect(isChord({}, key({ code: 'KeyJ', ctrlKey: true, shiftKey: true }))).toBe(false);
    expect(isChord({}, key({ code: 'KeyJ', ctrlKey: true, altKey: true }))).toBe(false);
    expect(isChord({}, key({ code: 'KeyJ' }))).toBe(false);
  });

  it('rejects both modifiers held together', () => {
    setPlatform('Linux x86_64');
    expect(isChord({}, key({ code: 'KeyJ', ctrlKey: true, metaKey: true }))).toBe(false);
    setPlatform('MacIntel');
    expect(isChord({}, key({ code: 'KeyJ', ctrlKey: true, metaKey: true }))).toBe(false);
  });

  it('is replaced entirely by the adapter chord', () => {
    const a = { isDockChord: (e: KeyboardEvent) => e.code === 'KeyQ' };
    expect(isChord(a, key({ code: 'KeyQ' }))).toBe(true);
    setPlatform('Linux x86_64');
    expect(isChord(a, key({ code: 'KeyJ', ctrlKey: true }))).toBe(false);
  });
});

describe('chordLabel', () => {
  it('names the default chord per platform and prefers the adapter label', () => {
    setPlatform('MacIntel');
    expect(chordLabel({})).toBe('Cmd+J');
    setPlatform('Win32');
    expect(chordLabel({})).toBe('Ctrl+J');
    expect(chordLabel({ chordLabel: () => 'Alt+X' })).toBe('Alt+X');
  });
});

describe('leaves', () => {
  it('lets the chord and adapter pass keys leave but nothing else', () => {
    setPlatform('Linux x86_64');
    const a = { passKey: (e: KeyboardEvent) => e.code === 'F5' };
    expect(leaves(a, key({ code: 'KeyJ', ctrlKey: true }))).toBe(true);
    expect(leaves(a, key({ code: 'F5' }))).toBe(true);
    expect(leaves(a, key({ code: 'KeyA' }))).toBe(false);
    expect(leaves({}, key({ code: 'F5' }))).toBe(false);
  });

  it('requires passKey to return exactly true', () => {
    const a = { passKey: () => 1 as unknown as boolean };
    setPlatform('Linux x86_64');
    expect(leaves(a, key({ code: 'KeyA' }))).toBe(false);
  });
});

describe('contain', () => {
  beforeEach(() => setPlatform('Linux x86_64'));

  it('stops key events from reaching the page but lets chord keys through', () => {
    const outer = document.createElement('div');
    const inner = document.createElement('input');
    outer.append(inner);
    document.body.append(outer);
    contain(inner, {});
    const seen: string[] = [];
    outer.addEventListener('keydown', (e) => seen.push(e.code));
    inner.dispatchEvent(key({ code: 'KeyA' }));
    inner.dispatchEvent(key({ code: 'KeyJ', ctrlKey: true }));
    expect(seen).toEqual(['KeyJ']);
  });

  it('covers keydown, keypress and keyup', () => {
    const outer = document.createElement('div');
    const inner = document.createElement('input');
    outer.append(inner);
    document.body.append(outer);
    contain(inner, {});
    const seen = vi.fn();
    for (const t of ['keydown', 'keypress', 'keyup']) outer.addEventListener(t, seen);
    for (const t of ['keydown', 'keypress', 'keyup']) inner.dispatchEvent(key({ code: 'KeyA' }, t));
    expect(seen).not.toHaveBeenCalled();
  });
});

describe('ownsEvent and keeps', () => {
  it('is true for events inside the dock, consent or tour and false elsewhere', () => {
    document.body.innerHTML = '<div class="ft-dock"><button id="a"></button></div><dialog class="ft-consent"><i id="b"></i></dialog><div class="ft-tour"><i id="c"></i></div><p id="d"></p>';
    const fire = (id: string): Event => {
      const e = new Event('click', { bubbles: true });
      document.getElementById(id)?.dispatchEvent(e);
      return e;
    };
    expect(ownsEvent(fire('a'))).toBe(true);
    expect(ownsEvent(fire('b'))).toBe(true);
    expect(ownsEvent(fire('c'))).toBe(true);
    expect(ownsEvent(fire('d'))).toBe(false);
  });

  it('is false when the target is not an element', () => {
    expect(ownsEvent(new Event('x'))).toBe(false);
    const e = new Event('x');
    Object.defineProperty(e, 'target', { value: document });
    expect(ownsEvent(e)).toBe(false);
  });

  it('keeps own events except keyboard chords that must leave', () => {
    setPlatform('Linux x86_64');
    document.body.innerHTML = '<div class="ft-dock"><input id="a"></div><p id="b"></p>';
    const seen: Record<string, boolean> = {};
    const a = document.getElementById('a') as HTMLElement;
    const b = document.getElementById('b') as HTMLElement;
    const run = (el: HTMLElement, init: KeyboardEventInit & { code: string }, name: string): void => {
      const handler = (e: Event): void => { seen[name] = keeps({}, e); };
      el.addEventListener('keydown', handler, { once: true });
      el.dispatchEvent(key(init));
    };
    run(a, { code: 'KeyA' }, 'plain');
    run(a, { code: 'KeyJ', ctrlKey: true }, 'chord');
    run(b, { code: 'KeyA' }, 'outside');
    expect(seen).toEqual({ plain: true, chord: false, outside: false });
  });

  it('keeps non keyboard events inside the dock', () => {
    document.body.innerHTML = '<div class="ft-dock"><button id="a"></button></div>';
    let kept = false;
    const a = document.getElementById('a') as HTMLElement;
    a.addEventListener('click', (e) => { kept = keeps({}, e); }, { once: true });
    a.dispatchEvent(new Event('click', { bubbles: true }));
    expect(kept).toBe(true);
  });
});

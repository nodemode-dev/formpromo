import { afterEach, describe, expect, it, vi } from 'vitest';

async function loadKeys(platform: string) {
  vi.resetModules();
  Object.defineProperty(navigator, 'platform', { value: platform, configurable: true });
  return import('@src/ui/keys');
}

function key(init: KeyboardEventInit & { code: string }): KeyboardEvent {
  return new KeyboardEvent('keydown', init);
}

afterEach(() => {
  vi.resetModules();
});

describe('keyText', () => {
  it('shows Mod as Ctrl off the Mac', async () => {
    const { keyText } = await loadKeys('Win32');
    expect(keyText('Mod+Shift+P')).toBe('Ctrl+Shift+P');
  });

  it('shows Mod as Cmd and Alt as Opt on the Mac', async () => {
    const { keyText } = await loadKeys('MacIntel');
    expect(keyText('Mod+Alt+3')).toBe('Cmd+Opt+3');
  });

  it('keeps Alt as written off the Mac', async () => {
    const { keyText } = await loadKeys('Linux x86_64');
    expect(keyText('Alt+1')).toBe('Alt+1');
  });

  it('leaves a bare key alone', async () => {
    const { keyText } = await loadKeys('Linux x86_64');
    expect(keyText('F5')).toBe('F5');
  });
});

describe('comboOf', () => {
  it('names a letter key from its code, not its character', async () => {
    const { comboOf } = await loadKeys('Win32');
    expect(comboOf(key({ code: 'KeyZ', key: 'y', ctrlKey: true }))).toBe('Mod+Z');
  });

  it('orders modifiers Mod, Alt, Shift before the key', async () => {
    const { comboOf } = await loadKeys('Win32');
    expect(comboOf(key({ code: 'KeyK', ctrlKey: true, shiftKey: true, altKey: true }))).toBe('Mod+Alt+Shift+K');
  });

  it('reads digits, function keys and the comma', async () => {
    const { comboOf } = await loadKeys('Win32');
    expect(comboOf(key({ code: 'Digit4', altKey: true }))).toBe('Alt+4');
    expect(comboOf(key({ code: 'F12' }))).toBe('F12');
    expect(comboOf(key({ code: 'Comma', ctrlKey: true }))).toBe('Mod+,');
  });

  it('gives an empty combo for keys it does not bind', async () => {
    const { comboOf } = await loadKeys('Win32');
    expect(comboOf(key({ code: 'Enter' }))).toBe('');
    expect(comboOf(key({ code: 'F13' }))).toBe('');
    expect(comboOf(key({ code: 'F0' }))).toBe('');
    expect(comboOf(key({ code: 'ArrowLeft', ctrlKey: true }))).toBe('');
  });

  it('uses the meta key as Mod on the Mac and keeps Ctrl separate', async () => {
    const { comboOf } = await loadKeys('MacIntel');
    expect(comboOf(key({ code: 'KeyN', metaKey: true }))).toBe('Mod+N');
    expect(comboOf(key({ code: 'KeyN', ctrlKey: true }))).toBe('Ctrl+N');
    expect(comboOf(key({ code: 'KeyN', metaKey: true, ctrlKey: true }))).toBe('Mod+Ctrl+N');
  });

  it('ignores the meta key off the Mac', async () => {
    const { comboOf } = await loadKeys('Win32');
    expect(comboOf(key({ code: 'KeyN', metaKey: true }))).toBe('N');
  });
});

describe('normalize', () => {
  it('upper cases single letter keys', async () => {
    const { normalize } = await loadKeys('Win32');
    expect(normalize('Mod+p')).toBe('Mod+P');
  });

  it('puts modifiers in a fixed order whatever the input order', async () => {
    const { normalize } = await loadKeys('Win32');
    expect(normalize('Shift+Alt+Ctrl+Mod+k')).toBe('Mod+Ctrl+Alt+Shift+K');
    expect(normalize('Shift+Mod+P')).toBe(normalize('Mod+Shift+P'));
  });

  it('keeps multi character keys as written', async () => {
    const { normalize } = await loadKeys('Win32');
    expect(normalize('Mod+F5')).toBe('Mod+F5');
  });

  it('drops a repeated modifier', async () => {
    const { normalize } = await loadKeys('Win32');
    expect(normalize('Mod+Mod+S')).toBe('Mod+S');
  });
});

describe('isTypingTarget', () => {
  it('is true for inputs, textareas and selects', async () => {
    const { isTypingTarget } = await loadKeys('Win32');
    expect(isTypingTarget(document.createElement('input'))).toBe(true);
    expect(isTypingTarget(document.createElement('textarea'))).toBe(true);
    expect(isTypingTarget(document.createElement('select'))).toBe(true);
  });

  it('is true inside a terminal', async () => {
    const { isTypingTarget } = await loadKeys('Win32');
    const term = document.createElement('div');
    term.className = 'xterm';
    const inner = document.createElement('span');
    term.appendChild(inner);
    expect(isTypingTarget(inner)).toBe(true);
  });

  it('is false for a plain element and for null', async () => {
    const { isTypingTarget } = await loadKeys('Win32');
    expect(isTypingTarget(document.createElement('div'))).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});

describe('standsDown', () => {
  it('stands down for a bare key typed into a field', async () => {
    const { standsDown } = await loadKeys('Win32');
    expect(standsDown('Alt+1', document.createElement('input'), undefined)).toBe(true);
    expect(standsDown('F5', document.createElement('textarea'), false)).toBe(true);
  });

  it('does not stand down for a Mod combo in a field', async () => {
    const { standsDown } = await loadKeys('Win32');
    expect(standsDown('Mod+S', document.createElement('input'), undefined)).toBe(false);
  });

  it('does not stand down when the command works in fields', async () => {
    const { standsDown } = await loadKeys('Win32');
    expect(standsDown('Alt+1', document.createElement('input'), true)).toBe(false);
  });

  it('does not stand down outside a field', async () => {
    const { standsDown } = await loadKeys('Win32');
    expect(standsDown('Alt+1', document.createElement('div'), undefined)).toBe(false);
  });
});

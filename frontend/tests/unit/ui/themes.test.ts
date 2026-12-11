import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ACCENTS,
  APPEARANCE,
  DEFAULT_ACCENT,
  DEFAULT_INTENSITY,
  DEFAULT_THEME,
  OLD_DEFAULT_THEME,
  STORAGE_KEY,
  THEMES,
  applyTheme,
  readChoice,
  saveChoice,
  setAccent,
  setIntensity,
  setTheme,
} from '@src/ui/themes';

const CORE = ['--bg-primary', '--bg-secondary', '--bg-tertiary', '--border-color', '--border-light', '--text-primary', '--text-secondary', '--text-muted', '--canvas-bg', '--grid-color'];

const luminance = (hex: string): number => {
  const n = parseInt(hex.replace('#', ''), 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
};

const rootVar = (name: string): string => document.documentElement.style.getPropertyValue(name);

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('style');
  document.body.className = '';
});

afterEach(() => {
  localStorage.clear();
});

describe('theme table', () => {
  it('has a default theme that exists', () => {
    expect(THEMES[DEFAULT_THEME]).toBeDefined();
  });

  it('gives every theme a label and the core colour variables as colour values', () => {
    for (const [id, theme] of Object.entries(THEMES)) {
      expect(theme.label.length, id).toBeGreaterThan(0);
      for (const key of CORE) {
        expect(theme.vars[key], `${id} ${key}`).toMatch(/^(#[0-9a-f]{6}|rgba?\([^)]+\))$/i);
      }
    }
  });

  it('marks a theme light exactly when its primary background is bright', () => {
    for (const [id, theme] of Object.entries(THEMES)) {
      const lum = luminance(theme.vars['--bg-primary']);
      if (theme.light) expect(lum, id).toBeGreaterThan(0.5);
      else expect(lum, id).toBeLessThan(0.5);
    }
  });

  it('offers accents that are full hex colours without duplicates and includes the default', () => {
    for (const a of ACCENTS) expect(a).toMatch(/^#[0-9a-f]{6}$/);
    expect(new Set(ACCENTS).size).toBe(ACCENTS.length);
    expect(ACCENTS).toContain(DEFAULT_ACCENT);
  });
});

describe('readChoice', () => {
  it('returns the defaults when nothing is saved', () => {
    expect(readChoice()).toEqual({ theme: DEFAULT_THEME, accentColor: DEFAULT_ACCENT, intensity: DEFAULT_INTENSITY });
  });

  it('returns a saved choice', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme: 'forest', accentColor: '#22c55e', intensity: 0.5 }));
    expect(readChoice()).toEqual({ theme: 'forest', accentColor: '#22c55e', intensity: 0.5 });
  });

  it('falls back to the theme an existing record was shown with for an unknown theme name', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme: 'nope', accentColor: '#22c55e' }));
    expect(readChoice().theme).toBe(OLD_DEFAULT_THEME);
    expect(readChoice().accentColor).toBe('#22c55e');
  });

  it('falls back to the default accent when it is empty or missing', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme: 'forest', accentColor: '' }));
    expect(readChoice().accentColor).toBe(DEFAULT_ACCENT);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme: 'forest' }));
    expect(readChoice().accentColor).toBe(DEFAULT_ACCENT);
  });

  it('clamps the intensity into zero to one and a half', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ intensity: 9 }));
    expect(readChoice().intensity).toBe(1.5);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ intensity: -3 }));
    expect(readChoice().intensity).toBe(0);
  });

  it('uses the default intensity for a non numeric value', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ intensity: 'strong' }));
    expect(readChoice().intensity).toBe(DEFAULT_INTENSITY);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ intensity: null }));
    expect(readChoice().intensity).toBe(DEFAULT_INTENSITY);
  });

  it('returns the defaults and logs when the stored text is not JSON', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    localStorage.setItem(STORAGE_KEY, '{broken');
    expect(readChoice()).toEqual({ theme: DEFAULT_THEME, accentColor: DEFAULT_ACCENT, intensity: DEFAULT_INTENSITY });
    expect(err).toHaveBeenCalledTimes(1);
  });
});

describe('saveChoice', () => {
  it('stores the choice with the appearance version', () => {
    saveChoice({ theme: 'ocean', accentColor: '#60a5fa', intensity: 0.7 });
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) as string);
    expect(saved).toEqual({ theme: 'ocean', accentColor: '#60a5fa', intensity: 0.7, appearance: APPEARANCE });
  });

  it('keeps unrelated keys already stored and overwrites the ones it owns', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ other: 'kept', theme: 'forest' }));
    saveChoice({ theme: 'ember', accentColor: '#f97316' });
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) as string);
    expect(saved.other).toBe('kept');
    expect(saved.theme).toBe('ember');
  });

  it('round trips through readChoice', () => {
    saveChoice({ theme: 'midnight', accentColor: '#a78bfa', intensity: 1.2 });
    expect(readChoice()).toEqual({ theme: 'midnight', accentColor: '#a78bfa', intensity: 1.2 });
  });

  it('does not throw when the stored text is corrupt', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    localStorage.setItem(STORAGE_KEY, 'not json');
    expect(() => saveChoice({ theme: 'ember', accentColor: '#f97316' })).not.toThrow();
    expect(err).toHaveBeenCalled();
  });
});

describe('applyTheme', () => {
  it('writes every variable of the chosen theme to the root', () => {
    applyTheme({ theme: 'forest', accentColor: '#22c55e', intensity: 1 });
    for (const [k, v] of Object.entries(THEMES.forest.vars)) expect(rootVar(k)).toBe(v);
  });

  it('sets the page background to the primary background', () => {
    applyTheme({ theme: 'ocean', accentColor: '#22c55e' });
    expect(document.documentElement.style.background).toContain('#06131c');
  });

  it('toggles the light class on the body with the theme', () => {
    applyTheme({ theme: 'light', accentColor: '#22c55e' });
    expect(document.body.classList.contains('theme-light')).toBe(true);
    applyTheme({ theme: 'forest', accentColor: '#22c55e' });
    expect(document.body.classList.contains('theme-light')).toBe(false);
  });

  it('falls back to the default theme for an unknown name', () => {
    applyTheme({ theme: 'missing', accentColor: '#22c55e' });
    expect(rootVar('--bg-primary')).toBe(THEMES[DEFAULT_THEME].vars['--bg-primary']);
  });

  it('uses the theme node colour when it has one and the secondary background when not', () => {
    applyTheme({ theme: 'light', accentColor: '#22c55e' });
    expect(rootVar('--bg-node')).toBe(THEMES.light.vars['--bg-node']);
    applyTheme({ theme: 'forest', accentColor: '#22c55e' });
    expect(rootVar('--bg-node')).toBe(THEMES.forest.vars['--bg-secondary']);
  });

  it('uses a softer shadow for light themes than for dark ones', () => {
    applyTheme({ theme: 'light', accentColor: '#22c55e' });
    const light = rootVar('--shadow-lg');
    applyTheme({ theme: 'forest', accentColor: '#22c55e' });
    expect(rootVar('--shadow-lg')).not.toBe(light);
  });

  it('derives the accent variables from the accent colour', () => {
    applyTheme({ theme: 'studio', accentColor: '#ff4f7a', intensity: 1 });
    expect(rootVar('--accent-color')).toBe('#ff4f7a');
    expect(rootVar('--accent-color-dim')).toBe('#ff4f7a33');
    expect(rootVar('--accent-color-hover')).toContain('#ff4f7a');
    expect(rootVar('--accent-tint')).toBe('rgba(255,79,122,0.06)');
    expect(rootVar('--accent-tint-strong')).toBe('rgba(255,79,122,0.1)');
  });

  it('expands a three digit accent for the tint colours', () => {
    applyTheme({ theme: 'studio', accentColor: '#f00' });
    expect(rootVar('--accent-tint')).toBe('rgba(255,0,0,0.06)');
  });

  it('expands a three digit accent for the dim colour', () => {
    applyTheme({ theme: 'studio', accentColor: '#f0a' });
    expect(rootVar('--accent-color-dim')).toBe('#ff00aa33');
  });

  it('falls back to the default tint when the accent is not a hex colour', () => {
    applyTheme({ theme: 'studio', accentColor: 'pink' });
    expect(rootVar('--accent-tint')).toBe('rgba(255,79,122,0.06)');
  });

  it('clamps the intensity it writes', () => {
    applyTheme({ theme: 'studio', accentColor: '#ff4f7a', intensity: 7 });
    expect(rootVar('--accent-intensity')).toBe('1.5');
    applyTheme({ theme: 'studio', accentColor: '#ff4f7a', intensity: -1 });
    expect(rootVar('--accent-intensity')).toBe('0');
  });

  it('defaults the intensity when the choice has none', () => {
    applyTheme({ theme: 'studio', accentColor: '#ff4f7a' });
    expect(rootVar('--accent-intensity')).toBe(String(DEFAULT_INTENSITY));
  });

  it('reads the saved choice when called without one', () => {
    saveChoice({ theme: 'ember', accentColor: '#f97316', intensity: 0.4 });
    applyTheme();
    expect(rootVar('--bg-primary')).toBe(THEMES.ember.vars['--bg-primary']);
    expect(rootVar('--accent-color')).toBe('#f97316');
    expect(rootVar('--accent-intensity')).toBe('0.4');
  });
});

describe('setters', () => {
  it('setTheme saves, applies and announces the change', () => {
    const seen: string[] = [];
    const on = (e: Event): void => void seen.push((e as CustomEvent).detail.key);
    document.addEventListener('nm:ui-settings-changed', on);
    setTheme('violet');
    document.removeEventListener('nm:ui-settings-changed', on);
    expect(readChoice().theme).toBe('violet');
    expect(rootVar('--bg-primary')).toBe(THEMES.violet.vars['--bg-primary']);
    expect(seen).toEqual(['theme']);
  });

  it('setTheme keeps the accent and intensity already chosen', () => {
    saveChoice({ theme: 'studio', accentColor: '#2dd4bf', intensity: 0.3 });
    setTheme('slate');
    expect(readChoice()).toEqual({ theme: 'slate', accentColor: '#2dd4bf', intensity: 0.3 });
  });

  it('setAccent keeps the theme and announces the accent key', () => {
    const seen: string[] = [];
    const on = (e: Event): void => void seen.push((e as CustomEvent).detail.key);
    document.addEventListener('nm:ui-settings-changed', on);
    saveChoice({ theme: 'ocean', accentColor: '#ff4f7a' });
    setAccent('#fbbf24');
    document.removeEventListener('nm:ui-settings-changed', on);
    expect(readChoice()).toMatchObject({ theme: 'ocean', accentColor: '#fbbf24' });
    expect(rootVar('--accent-color')).toBe('#fbbf24');
    expect(seen).toEqual(['accentColor']);
  });

  it('setIntensity clamps before saving', () => {
    setIntensity(4);
    expect(readChoice().intensity).toBe(1.5);
    expect(rootVar('--accent-intensity')).toBe('1.5');
    setIntensity(-2);
    expect(readChoice().intensity).toBe(0);
  });

  it('setIntensity announces the intensity key', () => {
    const seen: string[] = [];
    const on = (e: Event): void => void seen.push((e as CustomEvent).detail.key);
    document.addEventListener('nm:ui-settings-changed', on);
    setIntensity(0.8);
    document.removeEventListener('nm:ui-settings-changed', on);
    expect(seen).toEqual(['intensity']);
  });
});

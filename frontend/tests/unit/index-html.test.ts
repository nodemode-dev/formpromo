import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it } from 'vitest';

const html = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../../index.html'), 'utf-8');
const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((found) => found[1]);
const themeScript = scripts.find((text) => text.includes('formpromo_ui_settings')) ?? '';

const paint = (settings: Record<string, unknown> | null): CSSStyleDeclaration => {
  localStorage.clear();
  if (settings) localStorage.setItem('formpromo_ui_settings', JSON.stringify(settings));
  document.documentElement.removeAttribute('style');
  new Function(themeScript)();
  return document.documentElement.style;
};

describe('the theme script that runs before first paint', () => {
  beforeEach(() => localStorage.clear());

  it('is present in the page', () => {
    expect(themeScript).not.toBe('');
  });

  it('writes a valid dim accent for a six digit accent', () => {
    expect(paint({ accentColor: '#22c55e' }).getPropertyValue('--accent-color-dim')).toBe('#22c55e33');
  });

  it('expands a three digit accent before adding the alpha', () => {
    const style = paint({ accentColor: '#f00' });
    expect(style.getPropertyValue('--accent-color')).toBe('#f00');
    expect(style.getPropertyValue('--accent-color-dim')).toBe('#ff000033');
  });

  it('paints an accent and a background when nothing is stored', () => {
    const style = paint(null);
    expect(style.getPropertyValue('--accent-color')).toMatch(/^#[0-9a-f]{6}$/i);
    expect(style.getPropertyValue('--accent-color-dim')).toMatch(/^#[0-9a-f]{8}$/i);
  });

  it('survives a stored value that is not JSON', () => {
    localStorage.setItem('formpromo_ui_settings', '{broken');
    document.documentElement.removeAttribute('style');
    expect(() => new Function(themeScript)()).not.toThrow();
    expect(document.documentElement.style.getPropertyValue('--accent-color')).toMatch(/^#/);
  });
});

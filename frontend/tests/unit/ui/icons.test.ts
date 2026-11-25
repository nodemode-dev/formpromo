import { describe, expect, it } from 'vitest';
import { icon, iconNames } from '@src/ui/icons';

const svgOf = (html: string): SVGElement => {
  const t = document.createElement('template');
  t.innerHTML = html;
  return t.content.firstElementChild as unknown as SVGElement;
};

describe('icon', () => {
  it('draws an svg with the given size, in the current colour and hidden from assistive tech', () => {
    const s = svgOf(icon('check', 20));
    expect(s.tagName.toLowerCase()).toBe('svg');
    expect(s.getAttribute('width')).toBe('20');
    expect(s.getAttribute('height')).toBe('20');
    expect(s.getAttribute('stroke')).toBe('currentColor');
    expect(s.getAttribute('aria-hidden')).toBe('true');
    expect(s.querySelector('path')).not.toBeNull();
  });

  it('defaults to 16 pixels', () => {
    expect(svgOf(icon('check')).getAttribute('width')).toBe('16');
  });

  it('draws the same shape for the same name and different shapes for different names', () => {
    expect(icon('plus')).toBe(icon('plus'));
    expect(svgOf(icon('plus')).innerHTML).not.toBe(svgOf(icon('minus')).innerHTML);
  });

  it('falls back to the dot for a name it does not know', () => {
    expect(icon('no-such-icon')).toBe(icon('dot'));
    expect(icon('')).toBe(icon('dot'));
  });

  it('spins only the spinner', () => {
    expect(svgOf(icon('spinner')).getAttribute('class')).toContain('icon-spin');
    expect(svgOf(icon('check')).getAttribute('class')).toBe('icon');
  });
});

describe('iconNames', () => {
  it('lists unique names including the dot fallback', () => {
    const names = iconNames();
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain('dot');
  });

  it('only lists names that draw something other than the fallback, except the dot itself', () => {
    for (const n of iconNames()) {
      if (n === 'dot') continue;
      expect(icon(n), n).not.toBe(icon('dot'));
    }
  });

  it('covers every icon the home and file screens ask for', () => {
    const wanted = ['kits', 'style', 'info', 'templates', 'editor', 'preview', 'outputs', 'agents', 'settings', 'search', 'viewGrid', 'viewList', 'folder', 'arrowUp', 'close', 'plus', 'film', 'newFile', 'import', 'lock', 'chevronLeft', 'chevronRight', 'policyAsk', 'stop', 'image', 'duplicate', 'export', 'trash', 'chevronDown', 'check', 'home', 'infoCircle', 'folderOpen'];
    const names = new Set(iconNames());
    expect(wanted.filter((w) => !names.has(w))).toEqual([]);
  });

  it('gives every icon well formed markup', () => {
    for (const n of iconNames()) {
      const s = svgOf(icon(n));
      expect(s.querySelectorAll('*').length, n).toBeGreaterThan(0);
    }
  });
});

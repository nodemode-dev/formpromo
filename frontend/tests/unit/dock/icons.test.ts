import { describe, expect, it } from 'vitest';
import { dockIcon } from '@src/dock/icons';

describe('dockIcon', () => {
  it('wraps an svg in a sized hidden icon span', () => {
    const html = dockIcon('plus', 12);
    expect(html).toContain('ft-icon-12');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('<svg');
  });

  it('defaults to size sixteen', () => {
    expect(dockIcon('close')).toContain('ft-icon-16');
  });

  it('uses the terminal icon for an unknown name', () => {
    const svg = (s: string): string => s.slice(s.indexOf('<svg'), s.lastIndexOf('</svg>'));
    expect(svg(dockIcon('no-such-icon'))).toBe(svg(dockIcon('terminal')));
  });

  it('gives different artwork to different icons', () => {
    const names = ['plus', 'close', 'refresh', 'send', 'agent', 'agentChat', 'terminal', 'codex', 'cursor', 'antigravity', 'dockRight', 'dockBottom', 'menu'];
    expect(new Set(names.map((n) => dockIcon(n))).size).toBe(names.length);
  });
});

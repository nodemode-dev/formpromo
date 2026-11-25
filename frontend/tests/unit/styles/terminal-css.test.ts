import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../../../src/styles/terminal.css'), 'utf-8');
const rule = (selector: string): string => {
  const at = css.indexOf(`${selector} {`);
  return at < 0 ? '' : css.slice(at, css.indexOf('}', at));
};

describe('the dock rules of the terminal sheet', () => {
  it('keeps the agents menu inside the dock and lets it scroll when its rows are taller', () => {
    const menu = rule('#app > .ft-dock .ft-dock-menu');
    expect(menu).toMatch(/max-height:\s*calc\(100% - var\(--dock-head-h\)/);
    expect(menu).toMatch(/overflow-y:\s*auto/);
  });
});

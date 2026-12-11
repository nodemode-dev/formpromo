import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { VERSION } from '@src/version';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const read = (relative: string): string => readFileSync(resolve(REPO, relative), 'utf-8');
const escaped = (): string => VERSION.replace(/\./g, '\\.');

describe('the version sites', () => {
  it('is three dot separated integers with a one digit patch', () => {
    expect(VERSION).toMatch(/^\d+\.\d+\.\d$/);
  });

  it('is the same in the VERSION file', () => {
    expect(read('VERSION').trim()).toBe(`v${VERSION}`);
  });

  it('is the same in the interface, its package file and its lock file', () => {
    const pkg = JSON.parse(read('frontend/package.json'));
    const lock = JSON.parse(read('frontend/package-lock.json'));
    expect(pkg.version).toBe(VERSION);
    expect(lock.version).toBe(VERSION);
    expect(lock.packages[''].version).toBe(VERSION);
  });

  it('is the same in the engine and the desktop shell', () => {
    expect(read('backend/app/__init__.py')).toContain(`__version__ = "${VERSION}"`);
    expect(JSON.parse(read('src-tauri/tauri.conf.json')).version).toBe(VERSION);
    expect(read('src-tauri/Cargo.toml')).toMatch(new RegExp(`^version = "${escaped()}"$`, 'm'));
    expect(read('src-tauri/Cargo.lock')).toMatch(new RegExp(`^name = "formpromo"\\r?\\nversion = "${escaped()}"$`, 'm'));
  });

  it('heads the changelog and the README badge', () => {
    expect(read('CHANGELOG.md').match(/^## v(\S+) /m)?.[1]).toBe(VERSION);
    expect(read('README.md')).toContain(`badge/version-v${VERSION}-`);
    expect(read('README.md')).toContain(`badge/status-Live%20--%20v${VERSION}-`);
  });
});

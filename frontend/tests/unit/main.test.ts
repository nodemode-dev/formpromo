import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const calls: string[] = [];
let release: () => void = () => undefined;

vi.mock('@src/app/app', () => ({ startApp: vi.fn(() => void calls.push('app')) }));
vi.mock('@src/ui/i18n', () => ({
  startLanguage: vi.fn(() => {
    calls.push('language');
    return new Promise<void>((resolve) => {
      release = resolve;
    });
  }),
  startPageTranslator: vi.fn(() => void calls.push('translator')),
}));

const flush = async (): Promise<void> => {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
};

describe('main entry', () => {
  beforeEach(() => {
    calls.length = 0;
    vi.resetModules();
  });

  afterEach(() => {
    release();
  });

  it('starts the language before anything else', async () => {
    await import('@src/main');
    expect(calls).toEqual(['language']);
  });

  it('holds the app and the page translator back until the language has loaded', async () => {
    await import('@src/main');
    await flush();
    expect(calls).not.toContain('app');
    expect(calls).not.toContain('translator');
  });

  it('starts the app and then the page translator once the language is ready', async () => {
    await import('@src/main');
    release();
    await flush();
    expect(calls).toEqual(['language', 'app', 'translator']);
  });

  it('starts each of them exactly once', async () => {
    await import('@src/main');
    release();
    await flush();
    await flush();
    expect(calls.filter((c) => c === 'app')).toHaveLength(1);
    expect(calls.filter((c) => c === 'translator')).toHaveLength(1);
  });
});

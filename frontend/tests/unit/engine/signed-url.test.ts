import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setSigningKey, signedStage, signedUrl } from '@src/engine/signed-url';

const KEY = Uint8Array.from({ length: 32 }, (_, i) => i);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  setSigningKey(KEY);
});

afterEach(() => {
  setSigningKey(null);
  vi.useRealTimers();
});

describe('signed URLs', () => {
  it('matches the engine on a path, a plus, a space and a non-ASCII value', () => {
    const url = signedUrl('/api/kits/k%201/thumb/a?v=a+b&w=%20x&n=%C3%A9');
    expect(url).toBe('/api/kits/k%201/thumb/a?v=a+b&w=%20x&n=%C3%A9&fpx=1800&fps=DV6Tb8vTL8YG4RVLftBvZAJLC2uwXZBrkfXmr5rsiqE');
  });

  it('signs a staged film by its folder so the frame can load what it names', () => {
    expect(signedStage('/api/stages/k/abc/')).toBe('/api/stages/k/abc/~1800._AVTHAW_4Ythipq9wGXr9l1RZ-maGDFmnvbkwou7Myc/');
  });

  it('leaves a URL alone without a key, outside the engine or already signed', () => {
    const once = signedUrl('/api/jobs/j/file');
    expect(signedUrl(once)).toBe(once);
    expect(signedUrl('https://example.test/x')).toBe('https://example.test/x');
    setSigningKey(null);
    expect(signedUrl('/api/jobs/j/file')).toBe('/api/jobs/j/file');
    expect(signedStage('/api/stages/k/abc/')).toBe('/api/stages/k/abc/');
  });

  it('keeps a URL the same within a step and moves it on with the clock', () => {
    const first = signedUrl('/api/jobs/j/file');
    vi.setSystemTime(899_000);
    expect(signedUrl('/api/jobs/j/file')).toBe(first);
    vi.setSystemTime(900_000);
    expect(signedUrl('/api/jobs/j/file')).not.toBe(first);
  });
});

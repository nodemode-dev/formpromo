import { afterEach, describe, expect, it } from 'vitest';
import { keptToken, takeToken } from '@src/app/launch';

afterEach(() => {
  sessionStorage.clear();
  history.replaceState(null, '', '/');
});

describe('launch token', () => {
  it('takes the token out of the address at once and keeps it for a reload', () => {
    history.replaceState(null, '', '/?x=1#k=abc%2Fdef');
    expect(takeToken()).toBe('abc/def');
    expect(location.hash).toBe('');
    expect(location.search).toBe('?x=1');
    expect(keptToken()).toBe('abc/def');
  });

  it('leaves the address alone when there is no token', () => {
    history.replaceState(null, '', '/#other');
    expect(takeToken()).toBeNull();
    expect(location.hash).toBe('#other');
    expect(keptToken()).toBeNull();
  });
});

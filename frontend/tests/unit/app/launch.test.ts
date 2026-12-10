import { afterEach, describe, expect, it } from 'vitest';
import { takeToken } from '@src/app/launch';

afterEach(() => {
  sessionStorage.clear();
  history.replaceState(null, '', '/');
});

describe('launch token', () => {
  it('takes the token out of the address at once and keeps no copy', () => {
    history.replaceState(null, '', '/?x=1#k=abc%2Fdef');
    expect(takeToken()).toBe('abc/def');
    expect(location.hash).toBe('');
    expect(location.search).toBe('?x=1');
    expect(sessionStorage.length).toBe(0);
  });

  it('clears a copy an earlier version kept', () => {
    sessionStorage.setItem('formpromo.launch', 'old');
    history.replaceState(null, '', '/');
    expect(takeToken()).toBeNull();
    expect(sessionStorage.getItem('formpromo.launch')).toBeNull();
  });

  it('leaves the address alone when there is no token', () => {
    history.replaceState(null, '', '/#other');
    expect(takeToken()).toBeNull();
    expect(location.hash).toBe('#other');
  });
});

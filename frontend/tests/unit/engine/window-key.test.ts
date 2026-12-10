import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LOCAL_HEADERS } from '@src/engine/client';
import { signingKey } from '@src/engine/signed-url';
import { WINDOW_HEADER, claimWindow, keptWindowKey, loadSigningKey, takeClaim } from '@src/engine/window-key';
import { json } from '../_support/PF01';

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
  history.replaceState(null, '', '/');
  delete LOCAL_HEADERS[WINDOW_HEADER];
});

describe('window key', () => {
  it('takes the claim code out of the address and keeps it only until the engine answers', async () => {
    history.replaceState(null, '', '/?x=1#claim=code_123-abc');
    expect(takeClaim()).toBe('code_123-abc');
    expect(location.hash).toBe('');
    expect(location.search).toBe('?x=1');
    expect(sessionStorage.getItem('formpromo.claim')).toBe('code_123-abc');
    fetchMock.mockResolvedValue(json({ window: true, key: 'window-key-1' }));
    expect(await claimWindow('code_123-abc')).toBe(true);
    expect(sessionStorage.getItem('formpromo.claim')).toBeNull();
    expect(LOCAL_HEADERS[WINDOW_HEADER]).toBe('window-key-1');
    expect(keptWindowKey()).toBe('window-key-1');
    const [path, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(path).toBe('/api/agent/session');
    expect(init.body).toBe('{"code":"code_123-abc"}');
  });

  it('drops the claim code after a refusal and keeps it after a network error', async () => {
    history.replaceState(null, '', '/#claim=code_1');
    takeClaim();
    fetchMock.mockRejectedValueOnce(new TypeError('offline'));
    expect(await claimWindow('code_1')).toBe(false);
    expect(sessionStorage.getItem('formpromo.claim')).toBe('code_1');
    fetchMock.mockResolvedValueOnce(new Response('{"detail":"no"}', { status: 409 }));
    expect(await claimWindow('code_1')).toBe(false);
    expect(sessionStorage.getItem('formpromo.claim')).toBeNull();
    expect(LOCAL_HEADERS[WINDOW_HEADER]).toBeUndefined();
  });

  it('reads no old k fragment and clears the old stored token', () => {
    sessionStorage.setItem('formpromo.launch', 'old');
    history.replaceState(null, '', '/#k=old-token');
    expect(takeClaim()).toBe('');
    expect(sessionStorage.getItem('formpromo.launch')).toBeNull();
  });

  it('fetches the signing key with the window key only', async () => {
    await loadSigningKey();
    expect(fetchMock).not.toHaveBeenCalled();
    LOCAL_HEADERS[WINDOW_HEADER] = 'k';
    fetchMock.mockResolvedValue(json({ key: 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8' }));
    await loadSigningKey();
    expect(Array.from(signingKey() ?? [])).toEqual(Array.from({ length: 32 }, (_, i) => i));
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Headers).get(WINDOW_HEADER)).toBe('k');
  });
});

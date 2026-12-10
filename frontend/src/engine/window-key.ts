import { LOCAL_HEADERS, RpcFailure, post } from './client';
import { setSigningKey } from './signed-url';

export const WINDOW_HEADER = 'x-formpromo-window-key';
const KEY_STORE = 'formpromo.window';
const CLAIM_STORE = 'formpromo.claim';
const OLD_STORE = 'formpromo.launch';

function read(name: string): string {
  try {
    return sessionStorage.getItem(name) ?? '';
  } catch {
    return '';
  }
}

function write(name: string, value: string | null): void {
  try {
    if (value === null) sessionStorage.removeItem(name);
    else sessionStorage.setItem(name, value);
  } catch {
    return;
  }
}

export function takeClaim(): string {
  write(OLD_STORE, null);
  const found = /(?:^#|&)claim=([A-Za-z0-9_-]+)/.exec(location.hash);
  if (!found) return read(CLAIM_STORE);
  write(CLAIM_STORE, found[1]);
  const rest = location.hash.replace(/(?:^#|&)claim=[A-Za-z0-9_-]+/, '').replace(/^#?&?/, '');
  history.replaceState(history.state, '', `${location.pathname}${location.search}${rest ? `#${rest}` : ''}`);
  return found[1];
}

export function useWindowKey(key: string): void {
  LOCAL_HEADERS[WINDOW_HEADER] = key;
  write(KEY_STORE, key);
}

export async function claimWindow(code: string): Promise<boolean> {
  try {
    const got = await post<{ key?: unknown }>('/api/agent/session', { code });
    write(CLAIM_STORE, null);
    if (typeof got.key !== 'string' || !got.key) return false;
    useWindowKey(got.key);
    return true;
  } catch (e) {
    if (e instanceof RpcFailure) write(CLAIM_STORE, null);
    return false;
  }
}

export function keptWindowKey(): string {
  return read(KEY_STORE);
}

function fromB64url(text: string): Uint8Array {
  const plain = atob(text.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((text.length + 3) % 4));
  return Uint8Array.from(plain, (c) => c.charCodeAt(0));
}

export async function loadSigningKey(): Promise<void> {
  if (!LOCAL_HEADERS[WINDOW_HEADER]) return;
  try {
    const got = await post<{ key?: unknown }>('/api/agent/signing-key');
    setSigningKey(typeof got.key === 'string' && got.key ? fromB64url(got.key) : null);
  } catch {
    setSigningKey(null);
  }
}

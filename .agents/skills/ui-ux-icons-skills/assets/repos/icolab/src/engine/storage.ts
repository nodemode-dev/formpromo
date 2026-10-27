// Local persistence. Wrapped so a disabled/again-throwing storage never breaks
// the app (private mode, quota, etc.). In-memory fallback keeps the session live.

const mem = new Map<string, string>();

function ls(): Storage | null {
  try {
    const k = '__icolab_probe__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return window.localStorage;
  } catch {
    return null;
  }
}

const store = ls();

export function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = store ? store.getItem(key) : mem.get(key) ?? null;
    if (raw == null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveJSON(key: string, value: unknown): void {
  const raw = JSON.stringify(value);
  try {
    if (store) store.setItem(key, raw);
    else mem.set(key, raw);
  } catch {
    mem.set(key, raw);
  }
}

export function loadStr(key: string): string | null {
  try {
    return store ? store.getItem(key) : mem.get(key) ?? null;
  } catch {
    return null;
  }
}

export function saveStr(key: string, value: string): void {
  try {
    if (store) store.setItem(key, value);
    else mem.set(key, value);
  } catch {
    mem.set(key, value);
  }
}

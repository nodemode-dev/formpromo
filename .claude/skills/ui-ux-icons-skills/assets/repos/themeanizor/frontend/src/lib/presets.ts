// Per-section preset library, stored in localStorage (a design library that
// survives theme resets and applies across themes). Each preset captures the
// spec subtree(s) a section edits.

export interface Preset {
  name: string;
  data: Record<string, unknown>; // path -> deep-cloned subtree
}

const KEY = "themeanizor-presets-v1";

type Store = Record<string, Preset[]>;

function read(): Store {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}") as Store;
  } catch {
    return {};
  }
}

function write(store: Store): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* quota / privacy mode */
  }
}

export function listPresets(section: string): Preset[] {
  return read()[section] ?? [];
}

export function savePreset(section: string, preset: Preset): void {
  const store = read();
  const list = store[section] ?? [];
  const i = list.findIndex((p) => p.name === preset.name);
  if (i >= 0) list[i] = preset;
  else list.push(preset);
  store[section] = list;
  write(store);
}

export function removePreset(section: string, name: string): void {
  const store = read();
  store[section] = (store[section] ?? []).filter((p) => p.name !== name);
  write(store);
}

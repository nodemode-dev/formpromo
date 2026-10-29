import { Emitter } from './events';
import type { Aspect } from './types';

export const PAGES = ['kits', 'style', 'info', 'templates', 'editor', 'preview', 'outputs', 'agents'] as const;
export type PageId = (typeof PAGES)[number];

export interface UiPrefs {
  page: PageId;
  kitId: string | null;
  templateId: string | null;
  selection: { cut: string | null; aspect: Aspect | null; track: string | null };
  dock: { open: boolean; h: number };
  licence: string;
  role: string;
  startOnTemplates: boolean;
  autoShowHome: boolean;
  recentKits: string[];
}

const KEY = 'formpromo.ui';

export const DEFAULTS: UiPrefs = {
  page: 'kits',
  kitId: null,
  templateId: null,
  selection: { cut: null, aspect: null, track: null },
  dock: { open: false, h: 280 },
  licence: '',
  role: '',
  startOnTemplates: true,
  autoShowHome: true,
  recentKits: [],
};

function read(): UiPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(DEFAULTS);
    const j = JSON.parse(raw) as Partial<UiPrefs>;
    return {
      ...structuredClone(DEFAULTS),
      ...j,
      page: PAGES.includes(j.page as PageId) ? (j.page as PageId) : DEFAULTS.page,
      startOnTemplates: j.startOnTemplates !== false,
      autoShowHome: j.autoShowHome !== false,
      recentKits: Array.isArray(j.recentKits) ? j.recentKits.filter((x): x is string => typeof x === 'string').slice(0, 12) : [],
      selection: { ...DEFAULTS.selection, ...(j.selection ?? {}) },
      dock: { ...DEFAULTS.dock, ...(j.dock ?? {}) },
    };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

export class Prefs {
  readonly events = new Emitter<{ change: UiPrefs }>();
  value: UiPrefs = read();

  set(patch: Partial<UiPrefs>): void {
    const next = { ...this.value, ...patch };
    if (JSON.stringify(next) === JSON.stringify(this.value)) return;
    this.value = next;
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      return;
    } finally {
      this.events.emit('change', next);
    }
  }
}

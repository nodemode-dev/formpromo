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
  reopenLast: boolean;
  reduceMotion: boolean;
}

export const PREFS_KEY = 'formpromo.prefs';
const OLD_KEY = 'formpromo.ui';
const KEY = PREFS_KEY;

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
  reopenLast: true,
  reduceMotion: false,
};

const flag = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);
const text = (v: unknown, max = 400): string => (typeof v === 'string' ? v.slice(0, max) : '');
const id = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 && v.length <= 160 ? v : null);
const ASPECT_SET = new Set<string>(['16:9', '9:16', '1:1', '4:5', '3:4', '886:1920']);

export function validate(j: Partial<UiPrefs>): UiPrefs {
  const sel = (j.selection ?? {}) as Partial<UiPrefs['selection']>;
  const dock = (j.dock ?? {}) as Partial<UiPrefs['dock']>;
  const h = Number(dock.h);
  return {
    page: PAGES.includes(j.page as PageId) ? (j.page as PageId) : DEFAULTS.page,
    kitId: id(j.kitId),
    templateId: id(j.templateId),
    selection: { cut: id(sel.cut), aspect: ASPECT_SET.has(sel.aspect as string) ? (sel.aspect as Aspect) : null, track: typeof sel.track === 'string' ? sel.track.slice(0, 160) : null },
    dock: { open: flag(dock.open, false), h: Number.isFinite(h) ? Math.round(Math.max(140, Math.min(4000, h))) : DEFAULTS.dock.h },
    licence: text(j.licence),
    role: text(j.role, 80),
    startOnTemplates: flag(j.startOnTemplates, true),
    autoShowHome: flag(j.autoShowHome, true),
    recentKits: Array.isArray(j.recentKits) ? j.recentKits.filter((x): x is string => typeof x === 'string').slice(0, 12) : [],
    reopenLast: flag(j.reopenLast, true),
    reduceMotion: flag(j.reduceMotion, false),
  };
}

function read(): UiPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return validate(JSON.parse(raw) as Partial<UiPrefs>);
    const old = localStorage.getItem(OLD_KEY);
    if (!old) return structuredClone(DEFAULTS);
    const moved = validate(JSON.parse(old) as Partial<UiPrefs>);
    localStorage.setItem(KEY, JSON.stringify(moved));
    return moved;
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

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULTS, PAGES, PREFS_KEY, Prefs, validate } from '@src/engine/prefs';

beforeEach(() => {
  localStorage.clear();
});

describe('validate', () => {
  it('returns the defaults for an empty object', () => {
    expect(validate({})).toEqual(DEFAULTS);
  });

  it('keeps a known page and falls back for an unknown one', () => {
    for (const p of PAGES) expect(validate({ page: p }).page).toBe(p);
    expect(validate({ page: 'nope' as never }).page).toBe(DEFAULTS.page);
    expect(validate({ page: 7 as never }).page).toBe(DEFAULTS.page);
  });

  it('accepts ids up to 160 characters and rejects empty, longer or non-string ids', () => {
    expect(validate({ kitId: 'k'.repeat(160) }).kitId).toHaveLength(160);
    expect(validate({ kitId: 'k'.repeat(161) }).kitId).toBeNull();
    expect(validate({ kitId: '' }).kitId).toBeNull();
    expect(validate({ templateId: 5 as never }).templateId).toBeNull();
    expect(validate({ templateId: 'tpl' }).templateId).toBe('tpl');
  });

  it('accepts only the known aspect ratios in the selection', () => {
    for (const a of ['16:9', '9:16', '1:1', '4:5', '3:4', '886:1920']) {
      expect(validate({ selection: { cut: null, aspect: a as never, track: null } }).selection.aspect).toBe(a);
    }
    expect(validate({ selection: { cut: null, aspect: '2:1' as never, track: null } }).selection.aspect).toBeNull();
  });

  it('validates cut and track in the selection', () => {
    const s = validate({ selection: { cut: 'c'.repeat(200), aspect: null, track: 't'.repeat(200) } }).selection;
    expect(s.cut).toBeNull();
    expect(s.track).toHaveLength(160);
    expect(validate({ selection: { cut: 'main', aspect: null, track: '' } }).selection).toEqual({ cut: 'main', aspect: null, track: '' });
    expect(validate({ selection: { cut: 3, aspect: null, track: 4 } as never }).selection).toEqual({ cut: null, aspect: null, track: null });
  });

  it('clamps the dock height to the 140 to 4000 range and rounds it', () => {
    expect(validate({ dock: { open: false, h: 10 } }).dock.h).toBe(140);
    expect(validate({ dock: { open: false, h: 99999 } }).dock.h).toBe(4000);
    expect(validate({ dock: { open: false, h: 300.6 } }).dock.h).toBe(301);
    expect(validate({ dock: { open: false, h: -50 } }).dock.h).toBe(140);
  });

  it('uses the default dock height for a non numeric or infinite value', () => {
    expect(validate({ dock: { open: false, h: 'abc' as never } }).dock.h).toBe(DEFAULTS.dock.h);
    expect(validate({ dock: { open: false, h: Number.POSITIVE_INFINITY } }).dock.h).toBe(DEFAULTS.dock.h);
    expect(validate({ dock: { open: false, h: Number.NaN } }).dock.h).toBe(DEFAULTS.dock.h);
    expect(validate({ dock: {} as never }).dock.h).toBe(DEFAULTS.dock.h);
  });

  it('only accepts real booleans for flags', () => {
    expect(validate({ startOnTemplates: false }).startOnTemplates).toBe(false);
    expect(validate({ startOnTemplates: 'no' as never }).startOnTemplates).toBe(true);
    expect(validate({ reduceMotion: 1 as never }).reduceMotion).toBe(false);
    expect(validate({ reduceMotion: true }).reduceMotion).toBe(true);
    expect(validate({ dock: { open: 'yes' as never, h: 200 } }).dock.open).toBe(false);
  });

  it('truncates licence to 400 and role to 80 characters and blanks non strings', () => {
    expect(validate({ licence: 'x'.repeat(500) }).licence).toHaveLength(400);
    expect(validate({ role: 'y'.repeat(500) }).role).toHaveLength(80);
    expect(validate({ licence: 9 as never }).licence).toBe('');
  });

  it('keeps only string recent kits and at most twelve', () => {
    const many = Array.from({ length: 20 }, (_, i) => `k${i}`);
    expect(validate({ recentKits: many }).recentKits).toEqual(many.slice(0, 12));
    expect(validate({ recentKits: ['a', 3, null, 'b'] as never }).recentKits).toEqual(['a', 'b']);
    expect(validate({ recentKits: 'a' as never }).recentKits).toEqual([]);
  });

  it('does not alias the shared defaults', () => {
    const v = validate({});
    v.recentKits.push('x');
    v.selection.cut = 'z';
    expect(DEFAULTS.recentKits).toEqual([]);
    expect(DEFAULTS.selection.cut).toBeNull();
  });
});

describe('Prefs', () => {
  it('starts from the defaults when nothing is stored', () => {
    expect(new Prefs().value).toEqual(DEFAULTS);
  });

  it('does not share the default object between instances', () => {
    const a = new Prefs();
    a.value.recentKits.push('x');
    expect(new Prefs().value.recentKits).toEqual([]);
  });

  it('reads and validates stored values', () => {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ page: 'editor', kitId: 'k1', dock: { open: true, h: 5 }, junk: 1 }));
    const p = new Prefs();
    expect(p.value.page).toBe('editor');
    expect(p.value.kitId).toBe('k1');
    expect(p.value.dock).toEqual({ open: true, h: 140 });
    expect(p.value).not.toHaveProperty('junk');
  });

  it('falls back to defaults when the stored text is not JSON', () => {
    localStorage.setItem(PREFS_KEY, '{not json');
    expect(new Prefs().value).toEqual(DEFAULTS);
  });

  it('migrates the old key into the new one once', () => {
    localStorage.setItem('formpromo.ui', JSON.stringify({ page: 'outputs', reduceMotion: true }));
    const p = new Prefs();
    expect(p.value.page).toBe('outputs');
    expect(p.value.reduceMotion).toBe(true);
    expect(JSON.parse(localStorage.getItem(PREFS_KEY) ?? 'null')).toMatchObject({ page: 'outputs', reduceMotion: true });
  });

  it('prefers the new key over the old one', () => {
    localStorage.setItem('formpromo.ui', JSON.stringify({ page: 'outputs' }));
    localStorage.setItem(PREFS_KEY, JSON.stringify({ page: 'agents' }));
    expect(new Prefs().value.page).toBe('agents');
  });

  it('set merges a patch, persists it and emits change', () => {
    const p = new Prefs();
    const seen = vi.fn();
    p.events.on('change', seen);
    p.set({ page: 'preview', kitId: 'k9' });
    expect(p.value.page).toBe('preview');
    expect(p.value.kitId).toBe('k9');
    expect(p.value.role).toBe('');
    expect(seen).toHaveBeenCalledTimes(1);
    expect(seen.mock.calls[0]?.[0]).toBe(p.value);
    expect(JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}')).toMatchObject({ page: 'preview', kitId: 'k9' });
  });

  it('set with an unchanged value does nothing', () => {
    const p = new Prefs();
    const seen = vi.fn();
    p.events.on('change', seen);
    p.set({ page: DEFAULTS.page });
    p.set({});
    expect(seen).not.toHaveBeenCalled();
    expect(localStorage.getItem(PREFS_KEY)).toBeNull();
  });

  it('a value written by set is read back by a new instance', () => {
    const a = new Prefs();
    a.set({ licence: 'CC0', recentKits: ['a', 'b'], dock: { open: true, h: 333 } });
    const b = new Prefs();
    expect(b.value.licence).toBe('CC0');
    expect(b.value.recentKits).toEqual(['a', 'b']);
    expect(b.value.dock).toEqual({ open: true, h: 333 });
  });

  it('still updates the value and emits when storage refuses the write', () => {
    const p = new Prefs();
    const seen = vi.fn();
    p.events.on('change', seen);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    p.set({ role: 'editor' });
    expect(p.value.role).toBe('editor');
    expect(seen).toHaveBeenCalledTimes(1);
  });
});

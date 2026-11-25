import { describe, expect, it } from 'vitest';
import { jsonLegacy, moveLegacy, readSeen, readState, type DockStore } from '@src/dock/state';

class Mem implements DockStore {
  data = new Map<string, string>();
  getItem(k: string): string | null {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.data.set(k, v);
  }
  removeItem(k: string): void {
    this.data.delete(k);
  }
}

const D = { h: 280, w: 460 };

describe('readState', () => {
  it('returns closed bottom defaults when nothing is stored', () => {
    expect(readState(new Mem(), 'k', undefined, D)).toEqual({ open: false, side: 'bottom', h: 280, w: 460, tab: '' });
  });

  it('reads a stored state', () => {
    const m = new Mem();
    m.setItem('k', JSON.stringify({ open: true, side: 'right', h: 300, w: 500, tab: 'shell' }));
    expect(readState(m, 'k', undefined, D)).toEqual({ open: true, side: 'right', h: 300, w: 500, tab: 'shell' });
  });

  it('coerces wrong types back to defaults', () => {
    const m = new Mem();
    m.setItem('k', JSON.stringify({ open: 'yes', side: 'left', h: '300', w: null, tab: 4 }));
    expect(readState(m, 'k', undefined, D)).toEqual({ open: false, side: 'bottom', h: 280, w: 460, tab: '' });
  });

  it('falls back to defaults for corrupt json or a non object value', () => {
    const m = new Mem();
    m.setItem('k', '{oops');
    expect(readState(m, 'k', undefined, D).open).toBe(false);
    m.setItem('k', '42');
    expect(readState(m, 'k', undefined, D)).toEqual({ open: false, side: 'bottom', h: 280, w: 460, tab: '' });
  });

  it('prefers its own key over legacy keys', () => {
    const m = new Mem();
    m.setItem('k', JSON.stringify({ open: false, h: 111 }));
    m.setItem('old', JSON.stringify({ open: true, h: 222 }));
    expect(readState(m, 'k', ['old'], D)).toMatchObject({ open: false, h: 111 });
  });

  it('reads the first usable legacy key when its own key is empty', () => {
    const m = new Mem();
    m.setItem('b', JSON.stringify({ open: true, h: 222 }));
    m.setItem('a', '{broken');
    expect(readState(m, 'k', ['a', 'b'], D)).toMatchObject({ open: true, h: 222 });
  });

  it('uses a custom legacy reader and survives it throwing', () => {
    const m = new Mem();
    expect(readState(m, 'k', { keys: [], read: () => ({ open: true, side: 'right' }) }, D)).toMatchObject({ open: true, side: 'right' });
    expect(readState(m, 'k', { keys: [], read: () => { throw new Error('x'); } }, D).open).toBe(false);
  });
});

describe('jsonLegacy', () => {
  it('skips missing and invalid keys and tags the result with the seen flag', () => {
    const m = new Mem();
    m.setItem('b', JSON.stringify({ open: true }));
    expect(jsonLegacy(['a', 'b'], true).read(m)).toEqual({ open: true, seen: true });
    expect(jsonLegacy(['a'], true).read(m)).toBeNull();
  });

  it('ignores json values that are not objects', () => {
    const m = new Mem();
    m.setItem('a', '"text"');
    m.setItem('b', 'null');
    expect(jsonLegacy(['a', 'b']).read(m)).toBeNull();
  });
});

describe('readSeen', () => {
  it('is true only when the stored object has seen set to true', () => {
    const m = new Mem();
    expect(readSeen(m, 'k')).toBe(false);
    m.setItem('k', JSON.stringify({ seen: true }));
    expect(readSeen(m, 'k')).toBe(true);
    m.setItem('k', JSON.stringify({ seen: 'true' }));
    expect(readSeen(m, 'k')).toBe(false);
    m.setItem('k', '{bad');
    expect(readSeen(m, 'k')).toBe(false);
  });
});

describe('moveLegacy', () => {
  it('copies the legacy state under the new key and removes the old keys', () => {
    const m = new Mem();
    m.setItem('old1', JSON.stringify({ open: true, side: 'right', h: 333 }));
    m.setItem('old2', 'x');
    expect(moveLegacy(m, 'k', ['old1', 'old2'], D)).toBe(true);
    expect(m.getItem('old1')).toBeNull();
    expect(m.getItem('old2')).toBeNull();
    expect(JSON.parse(m.getItem('k') ?? 'null')).toEqual({ open: true, side: 'right', h: 333, w: 460, tab: '' });
  });

  it('carries the seen flag over when the legacy reader reports it', () => {
    const m = new Mem();
    m.setItem('old', JSON.stringify({ open: false }));
    const legacy = jsonLegacy(['old'], true);
    moveLegacy(m, 'k', legacy, D);
    expect(JSON.parse(m.getItem('k') ?? '{}').seen).toBe(true);
  });

  it('does nothing when the new key already exists, no legacy is given or no legacy key is set', () => {
    const m = new Mem();
    m.setItem('k', '{}');
    m.setItem('old', JSON.stringify({ open: true }));
    expect(moveLegacy(m, 'k', ['old'], D)).toBe(false);
    expect(m.getItem('old')).not.toBeNull();
    const n = new Mem();
    expect(moveLegacy(n, 'k', ['old'], D)).toBe(false);
    expect(moveLegacy(n, 'k', undefined, D)).toBe(false);
    expect(n.getItem('k')).toBeNull();
  });

  it('returns false when the store throws', () => {
    const m = new Mem();
    m.getItem = () => {
      throw new Error('denied');
    };
    expect(moveLegacy(m, 'k', ['old'], D)).toBe(false);
  });
});

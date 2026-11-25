import { describe, expect, it } from 'vitest';
import { ASPECTS } from '@src/engine/types';

describe('ASPECTS', () => {
  it('lists every aspect once', () => {
    expect(new Set(ASPECTS).size).toBe(ASPECTS.length);
  });

  it('writes each aspect as two positive whole numbers around a colon', () => {
    for (const a of ASPECTS) {
      const m = /^(\d+):(\d+)$/.exec(a);
      expect(m, a).not.toBeNull();
      expect(Number(m?.[1])).toBeGreaterThan(0);
      expect(Number(m?.[2])).toBeGreaterThan(0);
    }
  });

  it('starts with the landscape default the preview opens on', () => {
    expect(ASPECTS[0]).toBe('16:9');
  });

  it('includes the common landscape, portrait and square shapes', () => {
    expect(ASPECTS).toEqual(expect.arrayContaining(['16:9', '9:16', '1:1', '4:5']));
  });
});

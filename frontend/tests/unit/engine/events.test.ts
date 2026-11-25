import { describe, expect, it, vi } from 'vitest';
import { Emitter } from '@src/engine/events';

interface Map2 {
  a: number;
  b: string;
}

describe('Emitter', () => {
  it('delivers the value to every listener of that key only', () => {
    const e = new Emitter<Map2>();
    const a1 = vi.fn();
    const a2 = vi.fn();
    const b = vi.fn();
    e.on('a', a1);
    e.on('a', a2);
    e.on('b', b);
    e.emit('a', 5);
    expect(a1).toHaveBeenCalledWith(5);
    expect(a2).toHaveBeenCalledWith(5);
    expect(b).not.toHaveBeenCalled();
  });

  it('does nothing when emitting a key nobody listens to', () => {
    const e = new Emitter<Map2>();
    expect(() => e.emit('b', 'x')).not.toThrow();
  });

  it('stops delivering after the returned unsubscribe is called', () => {
    const e = new Emitter<Map2>();
    const fn = vi.fn();
    const off = e.on('a', fn);
    e.emit('a', 1);
    off();
    e.emit('a', 2);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('registers the same function once per key', () => {
    const e = new Emitter<Map2>();
    const fn = vi.fn();
    e.on('a', fn);
    e.on('a', fn);
    e.emit('a', 1);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('keeps delivering to later listeners when one throws and logs the failure', () => {
    const e = new Emitter<Map2>();
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const after = vi.fn();
    e.on('a', () => {
      throw new Error('boom');
    });
    e.on('a', after);
    e.emit('a', 3);
    expect(after).toHaveBeenCalledWith(3);
    expect(err).toHaveBeenCalledTimes(1);
    expect(String(err.mock.calls[0]?.[0])).toContain('a');
  });

  it('lets a listener unsubscribe itself during emit without skipping the others', () => {
    const e = new Emitter<Map2>();
    const second = vi.fn();
    const off = e.on('a', () => off());
    e.on('a', second);
    e.emit('a', 1);
    e.emit('a', 2);
    expect(second).toHaveBeenCalledTimes(2);
  });

  it('does not call a listener added during an emit until the next emit', () => {
    const e = new Emitter<Map2>();
    const late = vi.fn();
    e.on('a', () => {
      e.on('a', late);
    });
    e.emit('a', 1);
    expect(late).not.toHaveBeenCalled();
    e.emit('a', 2);
    expect(late).toHaveBeenCalledWith(2);
  });
});

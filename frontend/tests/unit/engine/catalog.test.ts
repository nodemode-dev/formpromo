import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Catalog, LICENCE_PRESETS } from '@src/engine/catalog';

const reply = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('Catalog', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('starts with fallback roles, no scene types and not loaded', () => {
    const c = new Catalog();
    expect(c.loaded).toBe(false);
    expect(c.roles()).toContain('logo');
    expect(c.roles().length).toBeGreaterThan(0);
    expect(c.sceneTypes()).toEqual([]);
  });

  it('loads from the engine, merges over defaults and emits change once', async () => {
    fetchMock.mockResolvedValue(reply({ types: { zoom: {}, alpha: {} }, roles: ['hero'], markers: ['m1'] }));
    const c = new Catalog();
    const seen = vi.fn();
    c.events.on('change', seen);
    await c.load();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe('/api/contracts/scene-types');
    expect(c.loaded).toBe(true);
    expect(c.roles()).toEqual(['hero']);
    expect(c.sceneTypes()).toEqual(['alpha', 'zoom']);
    expect(c.value.markers).toEqual(['m1']);
    expect(c.value.hosts).toContain('preview');
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it('keeps the fallback roles when the engine sends an empty or missing roles list', async () => {
    const fallback = new Catalog().roles();
    fetchMock.mockResolvedValueOnce(reply({ types: {}, roles: [] }));
    const a = new Catalog();
    await a.load();
    expect(a.roles()).toEqual(fallback);
    fetchMock.mockResolvedValueOnce(reply({ types: {} }));
    const b = new Catalog();
    await b.load();
    expect(b.roles()).toEqual(fallback);
  });

  it('does not fetch again once loaded unless forced', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(reply({ types: { a: {} }, roles: ['r'] })));
    const c = new Catalog();
    await c.load();
    await c.load();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await c.load(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('shares one request between concurrent loads', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(reply({ types: {}, roles: ['r'] })));
    const c = new Catalog();
    await Promise.all([c.load(), c.load(), c.load()]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('swallows a failed load, stays unloaded and can retry', async () => {
    fetchMock.mockResolvedValueOnce(reply({ detail: 'no' }, 500));
    const c = new Catalog();
    const seen = vi.fn();
    c.events.on('change', seen);
    await expect(c.load()).resolves.toBeUndefined();
    expect(c.loaded).toBe(false);
    expect(seen).not.toHaveBeenCalled();
    fetchMock.mockResolvedValueOnce(reply({ types: { t: {} }, roles: ['x'] }));
    await c.load();
    expect(c.loaded).toBe(true);
    expect(c.roles()).toEqual(['x']);
  });

  it('lists each licence preset once and includes CC0', () => {
    expect(LICENCE_PRESETS).toContain('CC0');
    expect(new Set(LICENCE_PRESETS).size).toBe(LICENCE_PRESETS.length);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { JobRegistry, isActive, isFinished } from '@src/engine/jobs';
import type { Job } from '@src/engine/types';

const job = (id: string, state: string, extra: Record<string, unknown> = {}): Job => ({ id, kind: 'build', state, ...extra }) as unknown as Job;

describe('job state helpers', () => {
  it('treats done, error and cancelled as finished and not active', () => {
    for (const s of ['done', 'error', 'cancelled']) {
      expect(isFinished(job('a', s))).toBe(true);
      expect(isActive(job('a', s))).toBe(false);
    }
  });

  it('treats queued and running as active and not finished', () => {
    for (const s of ['queued', 'running']) {
      expect(isActive(job('a', s))).toBe(true);
      expect(isFinished(job('a', s))).toBe(false);
    }
  });

  it('treats an unknown state as neither active nor finished', () => {
    expect(isActive(job('a', 'weird'))).toBe(false);
    expect(isFinished(job('a', 'weird'))).toBe(false);
  });
});

describe('JobRegistry', () => {
  it('stores a job and returns true on first upsert', () => {
    const r = new JobRegistry();
    expect(r.upsert(job('1', 'queued'))).toBe(true);
    expect(r.get('1')?.state).toBe('queued');
  });

  it('returns false and emits nothing when the same content is upserted again', () => {
    const r = new JobRegistry();
    const seen = vi.fn();
    r.events.on('job', seen);
    r.upsert(job('1', 'queued'));
    expect(r.upsert(job('1', 'queued'))).toBe(false);
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it('emits again when any field of the job changes', () => {
    const r = new JobRegistry();
    const seen = vi.fn();
    r.events.on('job', seen);
    r.upsert(job('1', 'running', { progress: 0.1 }));
    expect(r.upsert(job('1', 'running', { progress: 0.2 }))).toBe(true);
    expect(seen).toHaveBeenCalledTimes(2);
    expect(r.get('1')).toMatchObject({ progress: 0.2 });
  });

  it('returns undefined for an unknown id', () => {
    expect(new JobRegistry().get('nope')).toBeUndefined();
  });

  it('all returns a plain record keyed by id', () => {
    const r = new JobRegistry();
    r.upsert(job('1', 'queued'));
    r.upsert(job('2', 'done'));
    expect(Object.keys(r.all()).sort()).toEqual(['1', '2']);
  });

  it('replace reports whether anything changed', () => {
    const r = new JobRegistry();
    expect(r.replace([job('1', 'queued'), job('2', 'queued')])).toBe(true);
    expect(r.replace([job('1', 'queued'), job('2', 'queued')])).toBe(false);
    expect(r.replace([job('1', 'queued'), job('2', 'running')])).toBe(true);
    expect(r.replace([])).toBe(false);
  });

  it('running lists only queued and running jobs and filters by kind', () => {
    const r = new JobRegistry();
    r.replace([job('1', 'queued'), job('2', 'running', { kind: 'preview' }), job('3', 'done'), job('4', 'error')]);
    expect(r.running().map((j) => j.id).sort()).toEqual(['1', '2']);
    expect(r.running('preview').map((j) => j.id)).toEqual(['2']);
    expect(r.running('missing')).toEqual([]);
  });

  it('latest picks the newest started job of a kind and treats a missing start as zero', () => {
    const r = new JobRegistry();
    r.replace([job('1', 'done', { started: 100 }), job('2', 'done', { started: 300 }), job('3', 'done'), job('4', 'done', { kind: 'other', started: 900 })]);
    expect(r.latest('build')?.id).toBe('2');
    expect(r.latest('other')?.id).toBe('4');
    expect(r.latest('none')).toBeUndefined();
  });
});

describe('JobRegistry watch and wait', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('watch replays the current job asynchronously and then follows updates for that id only', async () => {
    const r = new JobRegistry();
    r.upsert(job('1', 'queued'));
    const fn = vi.fn();
    r.watch('1', fn);
    expect(fn).not.toHaveBeenCalled();
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(1);
    r.upsert(job('2', 'queued'));
    r.upsert(job('1', 'running'));
    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn.mock.calls[1]?.[0].state).toBe('running');
  });

  it('watch does not call back for an unknown id until it appears, and stops after unwatch', async () => {
    const r = new JobRegistry();
    const fn = vi.fn();
    const off = r.watch('9', fn);
    await Promise.resolve();
    expect(fn).not.toHaveBeenCalled();
    r.upsert(job('9', 'queued'));
    expect(fn).toHaveBeenCalledTimes(1);
    off();
    r.upsert(job('9', 'running'));
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('wait resolves with the finished job when an update arrives', async () => {
    const r = new JobRegistry();
    r.upsert(job('1', 'running'));
    const p = r.wait('1');
    r.upsert(job('1', 'done', { result: { ok: 1 } }));
    await expect(p).resolves.toMatchObject({ id: '1', state: 'done' });
  });

  it('wait resolves at once for a job that is already finished', async () => {
    const r = new JobRegistry();
    r.upsert(job('1', 'error'));
    await expect(r.wait('1')).resolves.toMatchObject({ state: 'error' });
  });

  it('wait ignores unfinished updates', async () => {
    const r = new JobRegistry();
    let done = false;
    const p = r.wait('1').then((j) => {
      done = true;
      return j;
    });
    r.upsert(job('1', 'queued'));
    r.upsert(job('1', 'running'));
    await Promise.resolve();
    expect(done).toBe(false);
    r.upsert(job('1', 'cancelled'));
    await expect(p).resolves.toMatchObject({ state: 'cancelled' });
  });

  it('wait polls the fallback every four seconds and resolves when it reports a finished job', async () => {
    const r = new JobRegistry();
    const fallback = vi.fn().mockResolvedValueOnce(job('1', 'running')).mockResolvedValue(job('1', 'done'));
    const p = r.wait('1', fallback);
    expect(fallback).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(3999);
    expect(fallback).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(fallback).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(4000);
    await expect(p).resolves.toMatchObject({ state: 'done' });
    await vi.advanceTimersByTimeAsync(20000);
    expect(fallback).toHaveBeenCalledTimes(2);
  });

  it('wait keeps polling when the fallback rejects', async () => {
    const r = new JobRegistry();
    const fallback = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValue(job('1', 'done'));
    const p = r.wait('1', fallback);
    await vi.advanceTimersByTimeAsync(4000);
    await vi.advanceTimersByTimeAsync(4000);
    await expect(p).resolves.toMatchObject({ state: 'done' });
    expect(fallback).toHaveBeenCalledTimes(2);
  });
});

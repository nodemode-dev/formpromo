import { Emitter } from './events';
import type { Job } from './types';

const DONE = new Set(['done', 'error', 'cancelled']);

export const isFinished = (j: Job): boolean => DONE.has(j.state);
export const isActive = (j: Job): boolean => j.state === 'queued' || j.state === 'running';

export class JobRegistry {
  readonly events = new Emitter<{ job: Job }>();
  private readonly map = new Map<string, Job>();
  private readonly sig = new Map<string, string>();

  all(): Record<string, Job> {
    return Object.fromEntries(this.map);
  }

  get(id: string): Job | undefined {
    return this.map.get(id);
  }

  upsert(job: Job): boolean {
    const s = JSON.stringify(job);
    if (this.sig.get(job.id) === s) return false;
    this.sig.set(job.id, s);
    this.map.set(job.id, job);
    this.events.emit('job', job);
    return true;
  }

  replace(jobs: Job[]): boolean {
    let changed = false;
    for (const j of jobs) if (this.upsert(j)) changed = true;
    return changed;
  }

  running(kind?: string): Job[] {
    return [...this.map.values()].filter((j) => isActive(j) && (!kind || j.kind === kind));
  }

  latest(kind: string): Job | undefined {
    return [...this.map.values()].filter((j) => j.kind === kind).sort((a, b) => (b.started ?? 0) - (a.started ?? 0))[0];
  }

  watch(id: string, fn: (job: Job) => void): () => void {
    const now = this.map.get(id);
    if (now) queueMicrotask(() => fn(now));
    return this.events.on('job', (j) => {
      if (j.id === id) fn(j);
    });
  }

  wait(id: string, fallback?: () => Promise<Job>): Promise<Job> {
    return new Promise<Job>((resolve) => {
      let timer: number | undefined;
      const off = this.watch(id, (j) => {
        if (!isFinished(j)) return;
        off();
        window.clearInterval(timer);
        resolve(j);
      });
      if (fallback) {
        timer = window.setInterval(() => {
          void fallback().then((j) => this.upsert(j)).catch(() => undefined);
        }, 4000);
      }
    });
  }
}

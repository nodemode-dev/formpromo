import type { Client } from '../engine/client';
import { isActive } from '../engine/jobs';
import type { State, Store } from '../engine/store';
import { VERSION } from '../version';
import { pendingClass, q, setAttr, setClass, setStyleVar, setText, setTitle, type Disposer } from './dom';
import { JobsList, jobName } from './jobs-list';
import { inTauri } from './tauri';

const POLL_MS = 5000;
const GB = 1024 ** 3;

interface Health { version?: string; memory?: { used: number; total: number } | null }

export class StatusBar {
  private readonly engine: HTMLElement;
  private readonly engineText: HTMLElement;
  private readonly mem: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly busy: HTMLButtonElement;
  private readonly bar: HTMLElement;
  private readonly steps: HTMLElement;
  private readonly jobs: JobsList;
  private busyOff: Disposer | null = null;
  private timer: number | undefined;
  private up = false;

  constructor(root: HTMLElement, private readonly store: Store, private readonly client: Client, showOutputs: () => void) {
    this.engine = q(root, '.cv-st-engine');
    this.engineText = q(root, '.cv-st-engine-text');
    this.mem = q(root, '.cv-st-mem');
    this.hint = q(root, '.cv-st-hint');
    this.busy = q<HTMLButtonElement>(root, '.cv-st-busy');
    this.bar = q(root, '.cv-st-bar');
    this.steps = q(root, '.cv-st-steps');
    setText(q(root, '.cv-st-ver'), `v${VERSION}`);
    this.jobs = new JobsList((id) => void this.store.cancelJob(id).catch(() => undefined), showOutputs);
    this.busy.addEventListener('click', () => this.jobs.toggle(this.busy));
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.up) void this.poll();
    });
  }

  render(st: State): void {
    const up = st.conn === 'up';
    setAttr(this.engine, 'data-state', st.conn);
    const version = st.boot?.version ?? '';
    if (up) setText(this.engineText, `Engine${version ? ` ${version}` : ''}${inTauri() ? ' · desktop' : ''}`);
    else setText(this.engineText, st.conn === 'denied' ? 'No session' : 'Engine offline');
    setTitle(this.engine, up ? `Connected to the engine. This window is formpromo v${VERSION}.` : st.conn === 'denied' ? 'No session with the engine' : 'Reconnecting to the engine');
    this.watch(up);

    const all = Object.values(st.jobs);
    const active = all.filter(isActive);
    if (!up) {
      setText(this.hint, st.conn === 'denied' ? 'This window lost its session; reopen FormPromo' : 'Reconnecting');
      setAttr(this.hint, 'data-tone', st.conn === 'denied' ? 'error' : 'warn');
    } else {
      const first = active.find((j) => j.message);
      setText(this.hint, first ? `${jobName(first)}: ${first.message}` : '');
      setAttr(this.hint, 'data-tone', null);
    }

    if (active.length && !this.busyOff) this.busyOff = pendingClass(this.busy);
    else if (!active.length && this.busyOff) {
      this.busyOff();
      this.busyOff = null;
    }
    const known = active.map((j) => j.progress).filter((p): p is number => p !== null);
    const pct = known.length ? Math.round((known.reduce((a, b) => a + Math.max(0, Math.min(1, b)), 0) / known.length) * 100) : null;
    setStyleVar(this.bar, '--p', `${pct ?? 0}%`);
    setAttr(this.bar, 'aria-valuenow', pct === null ? null : String(pct));
    const count = active.length === 1 ? '' : `${active.length} jobs`;
    setText(this.steps, [count, pct === null ? '' : `${pct}%`].filter(Boolean).join(' · '));
    this.jobs.update(all);
  }

  private watch(up: boolean): void {
    if (up === this.up) return;
    this.up = up;
    window.clearInterval(this.timer);
    this.timer = undefined;
    if (up) {
      void this.poll();
      this.timer = window.setInterval(() => void this.poll(), POLL_MS);
    }
  }

  private async poll(): Promise<void> {
    if (document.visibilityState === 'hidden') return;
    try {
      const h = await this.client.get<Health>('/api/health');
      const m = h.memory;
      if (!m || !m.total) {
        setText(this.mem, '');
        return;
      }
      const share = m.used / m.total;
      setText(this.mem, `Memory ${(m.used / GB).toFixed(1)} of ${Math.round(m.total / GB)} GB`);
      setTitle(this.mem, `The machine has ${Math.round(share * 100)} percent of its memory in use`);
      setClass(this.mem, 'is-high', share > 0.85);
    } catch {
      return;
    }
  }
}

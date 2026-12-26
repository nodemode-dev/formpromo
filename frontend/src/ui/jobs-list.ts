import { isActive } from '../engine/jobs';
import type { Job } from '../engine/types';
import { el, patchList, q, setHidden, setStyleVar, setText, setTitle } from './dom';
import { icon } from './icons';
import { onResize } from './typing';

const KINDS: Record<string, string> = {
  film: 'Film',
  formcut: 'FormCut project',
  formvfx: 'FormVFX project',
  encode: 'FormEncoder',
  'contact-sheet': 'Contact sheet',
  preview: 'Preview',
};

export const jobName = (j: Job): string => (Object.hasOwn(KINDS, j.kind) ? KINDS[j.kind] : j.kind);

export class JobsList {
  private readonly box: HTMLElement;
  private readonly list: HTMLElement;
  private readonly count: HTMLElement;
  private readonly empty: HTMLElement;
  private anchor: HTMLElement | null = null;

  constructor(private readonly stop: (id: string) => void, private readonly showAll: () => void) {
    this.box = el(`<div class="cv-jobs" role="dialog" aria-label="Jobs" hidden>
<div class="cv-jobs-head"><span class="cv-jobs-title">Jobs</span><span class="cv-jobs-count"></span><button type="button" class="btn btn-sm cv-jobs-all">Outputs</button></div>
<div class="cv-jobs-list"></div>
<div class="cv-jobs-empty">No background jobs are running.</div>
</div>`);
    this.list = q(this.box, '.cv-jobs-list');
    this.count = q(this.box, '.cv-jobs-count');
    this.empty = q(this.box, '.cv-jobs-empty');
    q(this.box, '.cv-jobs-all').addEventListener('click', () => {
      this.hide();
      this.showAll();
    });
    document.getElementById('overlay-root')?.appendChild(this.box);
    document.addEventListener(
      'pointerdown',
      (e) => {
        if (this.box.hidden) return;
        const t = e.target as Node;
        if (this.box.contains(t) || this.anchor?.contains(t)) return;
        this.hide();
      },
      true,
    );
    document.addEventListener('keydown', (e) => {
      if (!this.box.hidden && e.key === 'Escape') {
        e.preventDefault();
        this.hide();
      }
    });
    onResize(() => this.hide(), () => { if (this.isOpen && this.anchor) this.show(this.anchor); });
  }

  get isOpen(): boolean {
    return !this.box.hidden;
  }

  toggle(anchor: HTMLElement): void {
    if (this.isOpen) this.hide();
    else this.show(anchor);
  }

  show(anchor: HTMLElement): void {
    this.anchor = anchor;
    const r = anchor.getBoundingClientRect();
    setStyleVar(this.box, '--jobs-right', `${Math.max(8, Math.round(window.innerWidth - r.right))}px`);
    setStyleVar(this.box, '--jobs-bottom', `${Math.round(window.innerHeight - r.top + 6)}px`);
    setHidden(this.box, false);
  }

  hide(): void {
    setHidden(this.box, true);
  }

  update(jobs: Job[]): void {
    const active = jobs.filter(isActive).sort((a, b) => (a.started ?? 0) - (b.started ?? 0));
    patchList(this.list, active, {
      key: (j) => j.id,
      create: () => el(`<div class="cv-jobs-row"><span class="cv-jobs-name"></span><span class="cv-jobs-bar"><i></i></span><span class="cv-jobs-pct"></span><button type="button" class="icon-btn cv-jobs-stop" title="Stop" aria-label="Stop">${icon('stop', 14)}</button></div>`),
      update: (n, j) => {
        const name = q(n, '.cv-jobs-name');
        setText(name, jobName(j));
        setTitle(name, j.message ? `${jobName(j)}: ${j.message}` : jobName(j));
        const p = j.progress === null ? null : Math.max(0, Math.min(1, j.progress));
        setStyleVar(q(n, '.cv-jobs-bar'), '--p', p === null ? '0%' : `${Math.round(p * 100)}%`);
        setText(q(n, '.cv-jobs-pct'), p === null ? (j.state === 'queued' ? 'Queued' : '') : `${Math.round(p * 100)}%`);
        (q<HTMLButtonElement>(n, '.cv-jobs-stop')).onclick = () => this.stop(j.id);
      },
    });
    setText(this.count, active.length ? `${active.length} running` : '');
    setHidden(this.empty, active.length > 0);
  }
}

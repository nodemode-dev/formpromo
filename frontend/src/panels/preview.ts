import '../styles/p-preview.css';
import type { State } from '../engine/store';
import type { Aspect, PreviewResult } from '../engine/types';
import { ASPECTS } from '../engine/types';
import { el, patchList, q, setAttr, setClass, setDisabled, setHidden, setStyleVar, setText, setTitle } from '../ui/dom';
import type { PanelCtx, PanelDescriptor, PanelHandle } from '../ui/panel';
import { createPlayer } from '../ui/player';
import { segmented } from '../ui/widgets';

interface ClaimRow {
  id: string;
  text: string;
  source?: unknown;
  status?: string;
}

interface Rich extends Omit<PreviewResult, 'claims_under_check'> {
  claims?: ClaimRow[];
  claims_under_check?: Array<string | ClaimRow>;
  assets?: Array<{ id: string; kind: string; licence: string; credit?: string }>;
  track?: string | null;
}

function syncOptions(select: HTMLSelectElement, options: Array<{ value: string; label: string }>, value: string): void {
  patchList(select, options, {
    key: (o) => o.value || '__empty',
    create: (o) => new Option(o.label, o.value),
    update: (n, o) => {
      if (n.getAttribute('value') !== o.value) n.setAttribute('value', o.value);
      setText(n, o.label);
    },
  });
  if (select.value !== value && document.activeElement !== select) select.value = value;
}

function hue(type: string): number {
  let h = 0;
  for (const c of type) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 6;
}

const sourceText = (s: unknown): string => {
  if (!s) return '';
  if (typeof s === 'string') return s;
  const o = s as { kind?: string; ref?: string };
  return `${o.kind ?? ''} ${o.ref ?? ''}`.trim();
};

function mountPreview(host: HTMLElement, ctx: PanelCtx): PanelHandle {
  const { store, icons: icon } = ctx;
  const slot = host.querySelector<HTMLElement>('[data-slot=body]') ?? host;
  const root = el(`<div class="pv">
<div class="pv-main">
<div class="pv-head">
<div class="pv-cuts"></div>
<div class="pv-aspects"></div>
<select class="select pv-track" aria-label="Track"></select>
<span class="pv-spacer"></span>
<span class="pv-state"></span>
<button type="button" class="btn btn-primary pv-build">${icon('refresh', 14)}<span>Build</span></button>
</div>
<div class="pv-stage"><div class="pv-player"></div></div>
<div class="pv-strip" aria-label="Scenes"></div>
</div>
<aside class="pv-report">
<section class="pv-card pv-build-card"><h3>Build</h3><dl class="pv-facts"><dt>Length</dt><dd class="pv-f-len"></dd><dt>Size</dt><dd class="pv-f-size"></dd><dt>Track</dt><dd class="pv-f-track"></dd><dt>Checks</dt><dd class="pv-f-checks"></dd></dl><div class="pv-error" hidden></div></section>
<section class="pv-card pv-lists" data-tab="shots">
<div class="pv-tabs" role="tablist" aria-label="Build report">
<button type="button" class="pv-tab" role="tab" data-tab="shots"><span>Shots</span><span class="pv-tab-n"></span></button>
<button type="button" class="pv-tab" role="tab" data-tab="claims"><span>Claims</span><span class="pv-tab-n"></span></button>
<button type="button" class="pv-tab pv-check" role="tab" data-tab="checks" title="Claims under check"><span>Check</span><span class="pv-tab-n"></span></button>
<button type="button" class="pv-tab" role="tab" data-tab="notes"><span>Notes</span><span class="pv-tab-n"></span></button>
<button type="button" class="pv-tab" role="tab" data-tab="credits"><span>Credits</span><span class="pv-tab-n"></span></button>
</div>
<div class="pv-pane" data-pane="shots" role="tabpanel"><div class="pv-shots"></div></div>
<div class="pv-pane" data-pane="claims" role="tabpanel"><div class="pv-claims"></div></div>
<div class="pv-pane" data-pane="checks" role="tabpanel"><div class="pv-checks"></div></div>
<div class="pv-pane" data-pane="notes" role="tabpanel"><div class="pv-notes"></div></div>
<div class="pv-pane" data-pane="credits" role="tabpanel"><div class="pv-credits"></div></div>
</section>
</aside>
<div class="pv-chooser" hidden><div class="pv-chooser-box"><div class="pv-chooser-icon">${icon('preview', 22)}</div><div class="pv-chooser-title"></div><div class="pv-chooser-text"></div><div class="pv-chooser-actions"><button type="button" class="btn btn-primary pv-ch-kit">Pick a kit</button><button type="button" class="btn pv-ch-tpl">Pick a template</button></div></div></div>
</div>`);
  slot.appendChild(root);

  const player = createPlayer(q(root, '.pv-player'), { emptyText: 'Press Build to render the film' });
  const cutsEl = q(root, '.pv-cuts');
  const strip = q(root, '.pv-strip');
  const trackSel = q<HTMLSelectElement>(root, '.pv-track');
  const buildBtn = q<HTMLButtonElement>(root, '.pv-build');
  const stateEl = q(root, '.pv-state');
  const errorEl = q(root, '.pv-error');
  let active = false;
  let builtSig = '';
  let loadedSig = '';
  let timer = 0;
  let currentShot = -1;
  const lists = q(root, '.pv-lists');
  const shotList = q(root, '.pv-shots');
  const tabBtns = Array.from(lists.querySelectorAll<HTMLButtonElement>('.pv-tab'));
  let tab = 'shots';
  const showTab = (next: string): void => {
    tab = next;
    setAttr(lists, 'data-tab', tab);
    for (const b of tabBtns) {
      const on = b.dataset.tab === tab;
      setClass(b, 'is-active', on);
      setAttr(b, 'aria-selected', on ? 'true' : 'false');
      setAttr(b, 'tabindex', on ? '0' : '-1');
    }
  };
  tabBtns.forEach((b, i) => {
    b.addEventListener('click', () => showTab(b.dataset.tab ?? 'shots'));
    b.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const next = tabBtns[(i + (e.key === 'ArrowRight' ? 1 : tabBtns.length - 1)) % tabBtns.length];
      showTab(next.dataset.tab ?? 'shots');
      next.focus();
    });
  });
  showTab(tab);
  const counts = (r: Rich | null, n: Record<string, number>): void => {
    for (const b of tabBtns) setText(q(b, '.pv-tab-n'), r ? String(n[b.dataset.tab ?? ''] ?? 0) : '');
  };

  const aspectSeg = segmented<string>(ASPECTS.map((a) => ({ value: a, label: a })), (a) => {
    const [w, h] = a.split(':').map(Number);
    player.setAspect(w, h);
    store.setSelection({ aspect: a as Aspect });
  }, 'Aspect');
  q(root, '.pv-aspects').appendChild(aspectSeg.el);

  trackSel.addEventListener('change', () => store.setSelection({ track: trackSel.value }));
  buildBtn.addEventListener('click', () => {
    builtSig = '';
    loadedSig = '';
    void store.buildPreview();
  });
  q(root, '.pv-ch-kit').addEventListener('click', () => ctx.go('kits'));
  q(root, '.pv-ch-tpl').addEventListener('click', () => ctx.go('templates'));

  const signature = (st: State): string => JSON.stringify([st.kitId, st.templateId, st.selection, st.template, st.kit?.info, st.kit?.style, st.kit?.assets, st.kit?.music]);

  const ensure = (): void => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      const st = store.state;
      if (!active || !st.kitId || !st.templateId || !st.selection.cut || !st.kit || !st.template) return;
      const sig = signature(st);
      if (sig === builtSig) return;
      builtSig = sig;
      void store.buildPreview();
    }, 200);
  };

  const rows = <T,>(container: HTMLElement, items: T[], key: (i: T) => string, fill: (n: HTMLElement, i: T) => void, html: string): void => {
    patchList(container, items, { key, create: () => el(html), update: fill });
  };

  const empty = (container: HTMLElement, text: string, on: boolean): void => {
    let n = container.querySelector<HTMLElement>(':scope > .pv-none');
    if (!n) {
      n = el('<div class="pv-none"></div>');
      container.appendChild(n);
    }
    setText(n, text);
    setHidden(n, !on);
  };

  const renderReport = (r: Rich | null, error: string | null): void => {
    setHidden(errorEl, !error);
    setText(errorEl, error ?? '');
    const fps = r?.fps || 30;
    setText(q(root, '.pv-f-len'), r ? `${(r.frames / fps).toFixed(1)} s, ${r.frames} frames at ${fps} fps` : 'Not built');
    setText(q(root, '.pv-f-size'), r ? `${r.width} x ${r.height}` : '');
    setText(q(root, '.pv-f-track'), r ? r.track || 'Silent bed' : '');
    const checkCount = r?.claims_under_check?.length ?? 0;
    const factChecks = q(root, '.pv-f-checks');
    setText(factChecks, r ? (checkCount ? `${checkCount} ${checkCount === 1 ? 'claim builds' : 'claims build'} with a warning` : 'Every claim verified') : '');
    setClass(factChecks, 'is-warn', checkCount > 0);
    const shots = r?.shots ?? [];
    const shotsEl = shotList;
    rows(shotsEl, shots, (s) => `${s.id}@${s.start}`, (n, s) => {
      const cells = n.children;
      setText(cells[0], s.id);
      setText(cells[1], s.type);
      setText(cells[2], `${(s.start / fps).toFixed(1)}s`);
      setText(cells[3], String(s.frames));
      n.onclick = () => player.seek(s.start);
    }, '<button type="button" class="pv-row pv-shot-row"><span class="mono"></span><span></span><span class="mono"></span><span class="mono"></span></button>');
    const used = r?.claims ?? [];
    rows(q(root, '.pv-claims'), used, (c) => c.id, (n, c) => {
      setText(n.querySelector('.pv-claim-id'), c.id);
      const st = n.querySelector<HTMLElement>('.chip');
      if (st) {
        setText(st, c.status ?? 'verified');
        setAttr(st, 'data-tone', c.status === 'check' ? 'warn' : 'ok');
      }
      setText(n.querySelector('.pv-claim-text'), c.text);
      setText(n.querySelector('.pv-claim-src'), sourceText(c.source));
    }, '<div class="pv-claim"><div class="pv-claim-head"><span class="pv-claim-id mono"></span><span class="chip"></span></div><div class="pv-claim-text"></div><div class="pv-claim-src mono"></div></div>');
    empty(q(root, '.pv-claims'), 'No claim is used', r !== null && used.length === 0);
    const checkIds = (r?.claims_under_check ?? []).map((c) => (typeof c === 'string' ? c : c.id));
    const checks = checkIds.map((id) => used.find((c) => c.id === id) ?? { id, text: '' });
    rows(q(root, '.pv-checks'), checks, (c) => c.id, (n, c) => {
      setText(n.querySelector('.pv-claim-id'), c.id);
      setText(n.querySelector('.pv-claim-text'), c.text);
      setText(n.querySelector('.pv-claim-src'), sourceText((c as ClaimRow).source));
    }, '<div class="pv-claim is-warn"><div class="pv-claim-head"><span class="pv-claim-id mono"></span><span class="chip" data-tone="warn">builds with a warning</span></div><div class="pv-claim-text"></div><div class="pv-claim-src mono"></div></div>');
    empty(q(root, '.pv-checks'), 'None', r !== null && checks.length === 0);
    setClass(q(root, '.pv-check'), 'has-items', checks.length > 0);
    const notes = r?.notes ?? [];
    const seen = new Map<string, number>();
    const keyed = notes.map((t) => {
      const k = (seen.get(t) ?? 0) + 1;
      seen.set(t, k);
      return { t, key: `${k}:${t}` };
    });
    rows(q(root, '.pv-notes'), keyed, (n) => n.key, (n, i) => setText(n, i.t), '<div class="pv-note"></div>');
    empty(q(root, '.pv-notes'), 'No notes', r !== null && notes.length === 0);
    const credits = r?.assets ?? [];
    rows(q(root, '.pv-credits'), credits, (a) => a.id, (n, a) => {
      setText(n.children[0], a.id);
      setText(n.children[1], a.licence);
      setText(n.children[2], a.credit ?? '');
      setTitle(n, `${a.kind}`);
    }, '<div class="pv-credit"><span class="mono"></span><span></span><span></span></div>');
    empty(q(root, '.pv-credits'), 'No assets', r !== null && credits.length === 0);
    counts(r, { shots: shots.length, claims: used.length, checks: checks.length, notes: notes.length, credits: credits.length });
    rows(strip, shots, (s) => `${s.id}@${s.start}`, (n, s) => {
      setStyleVar(n, 'flex-grow', String(s.frames));
      setAttr(n, 'data-c', String(hue(s.type)));
      setAttr(n, 'data-start', String(s.start));
      setAttr(n, 'data-end', String(s.start + s.frames));
      setText(n.firstElementChild, s.id);
      setTitle(n, `${s.id}, ${s.type}`);
      n.onclick = () => player.seek(s.start);
    }, '<button type="button" class="pv-shot"><span></span></button>');
    currentShot = -1;
  };

  const highlight = (frame: number): void => {
    const nodes = Array.from(strip.children) as HTMLElement[];
    const idx = nodes.findIndex((n) => frame >= Number(n.dataset.start) && frame < Number(n.dataset.end));
    if (idx === currentShot) return;
    currentShot = idx;
    nodes.forEach((n, i) => setClass(n, 'is-current', i === idx));
    Array.from(shotList.querySelectorAll<HTMLElement>(':scope > .pv-row')).forEach((n, i) => setClass(n, 'is-current', i === idx));
  };
  const offFrame = player.events.on('frame', ({ frame }) => highlight(frame));

  const renderState = (): void => {
    const st = store.state;
    const pv = st.preview;
    const noKit = !st.kitId || !st.kit;
    const noTpl = !st.templateId || !st.template;
    const chooser = q(root, '.pv-chooser');
    setHidden(chooser, !(noKit || noTpl));
    setText(q(chooser, '.pv-chooser-title'), noKit ? 'Pick a kit to preview' : 'Pick a template to preview');
    setText(q(chooser, '.pv-chooser-text'), noKit ? 'A preview is a template built from a kit. Open the Kits page to pick or create one.' : 'Open the Templates page and press Use on the film you want to see.');
    setHidden(q(chooser, '.pv-ch-kit'), !noKit);
    const t = st.template;
    patchList(cutsEl, t?.cuts ?? [], {
      key: (c) => c.id,
      create: (c) => {
        const b = el<HTMLButtonElement>('<button type="button" class="pv-cut"><b></b><span></span></button>');
        b.addEventListener('click', () => store.setSelection({ cut: c.id }));
        return b;
      },
      update: (n, c) => {
        setText(n.querySelector('b'), c.id);
        setText(n.querySelector('span'), `${c.seconds}s`);
        setClass(n, 'is-active', st.selection.cut === c.id);
      },
    });
    aspectSeg.set(st.selection.aspect);
    aspectSeg.enable(t?.aspects ?? []);
    if (st.selection.aspect) {
      const [aw, ah] = st.selection.aspect.split(':').map(Number);
      player.setAspect(aw, ah);
    }
    const tracks = st.kit?.music ?? [];
    syncOptions(trackSel, [{ value: '', label: tracks.length ? 'Silent' : 'No music' }, ...tracks.map((m) => ({ value: m.id, label: m.title || m.id }))], st.selection.track ?? '');
    setDisabled(buildBtn, noKit || noTpl || pv.state === 'building');
    setText(stateEl, pv.state === 'building' ? 'Building' : pv.state === 'error' ? 'Build failed' : pv.state === 'ready' ? 'Built' : '');
    setClass(stateEl, 'is-error', pv.state === 'error');
    player.setBusy(pv.state === 'building');
    if (pv.state === 'ready' && pv.result) {
      const sig = JSON.stringify(pv.result);
      if (sig !== loadedSig) {
        loadedSig = sig;
        player.setError(null);
        void player.load(pv.result);
      }
      renderReport(pv.result as Rich, null);
    } else if (pv.state === 'error') {
      player.setError(pv.error);
      renderReport((pv.result as Rich | null) ?? null, pv.error);
    } else if (pv.state === 'idle') {
      renderReport(null, null);
    }
  };

  const offs = (['preview', 'selection', 'kit', 'template', 'templates'] as const).map((ev) => store.events.on(ev, () => {
    renderState();
    if (ev !== 'preview') ensure();
  }));
  renderState();

  return {
    shown() {
      active = true;
      renderState();
      ensure();
    },
    hidden() {
      active = false;
      window.clearTimeout(timer);
      if (player.playing()) player.pause();
    },
    dispose() {
      offs.forEach((off) => off());
      offFrame();
      player.dispose();
    },
  };
}

const descriptor: PanelDescriptor = {
  id: 'preview',
  title: 'Preview',
  icon: 'preview',
  order: 60,
  placement: 'page',
  mount: mountPreview,
};

export default descriptor;

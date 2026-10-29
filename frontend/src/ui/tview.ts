import '../styles/tview.css';
import type { Aspect, Job, Kit, PreviewResult, Template, TemplateRow } from '../engine/types';
import { holdOverlay } from './dialogs';
import { el, escapeHtml, q, qa, setClass, setDisabled, setStyleVar, setText, setTitle } from './dom';
import { icon } from './icons';
import type { PanelCtx } from './panel';
import { createPlayer, type Player } from './player';
import { segmented } from './widgets';

const SAMPLE = 'formpromo-sample';
const NAMES: Record<string, string> = { '16:9': 'Landscape', '9:16': 'Vertical', '1:1': 'Square', '4:5': 'Portrait', '3:4': 'iPad', '886:1920': 'iPhone' };

type TileState = 'queued' | 'building' | 'loading' | 'ready' | 'error';

interface Tile {
  aspect: Aspect;
  root: HTMLElement;
  player: Player;
  status: HTMLElement;
  time: HTMLElement;
  bar: HTMLElement;
  redo: HTMLButtonElement;
  state: TileState;
  result: PreviewResult | null;
}

export interface ViewOptions {
  row: TemplateRow;
  miss: string[];
  use(): void;
  duplicate(): void;
}

let sampleKit: Kit | null = null;
let closeCurrent: (() => void) | null = null;

const secs = (frames: number, fps: number): string => (frames / (fps || 30)).toFixed(1);

export async function openTemplateView(ctx: PanelCtx, opts: ViewOptions): Promise<void> {
  const { store, client } = ctx;
  const row = opts.row;
  let tpl: Template;
  try {
    tpl = await client.get<Template>(`/api/templates/${encodeURIComponent(row.id)}`);
  } catch (e) {
    ctx.toast(e instanceof Error ? e.message : String(e), 'error');
    return;
  }
  const activeKit = store.state.kit;
  const kitFits = !!activeKit && opts.miss.length === 0;
  const ownSample = store.state.kitId === SAMPLE;
  let source: 'kit' | 'sample' = kitFits ? 'kit' : 'sample';
  if (source === 'sample' && !sampleKit) {
    try {
      sampleKit = await client.get<Kit>(`/api/kits/${SAMPLE}`);
    } catch {
      sampleKit = null;
    }
  }
  closeCurrent?.();

  const aspects = tpl.aspects;
  const height = aspects.length <= 3 ? 320 : 248;
  const lastFocus = document.activeElement as HTMLElement | null;
  const scrim = el(`<div class="scrim tv">
<div class="tv-box" role="dialog" aria-modal="true" tabindex="-1">
<header class="tv-head"><h2 class="tv-name"></h2><button type="button" class="icon-btn tv-close" aria-label="Close" title="Close (Escape)">${icon('close', 16)}</button></header>
<p class="tv-desc"></p>
<div class="tv-bar">
<div class="tv-cuts" role="group" aria-label="Cut"></div>
<div class="tv-src"></div>
<span class="tv-spacer"></span>
<button type="button" class="btn tv-all"><span class="tv-all-text">Play all</span></button>
<button type="button" class="btn tv-sound" aria-pressed="false"><span class="tv-sound-icon">${icon('mute', 14)}</span><span>Sound</span></button>
</div>
<div class="tv-grid" style="--tv-h:${height}px"></div>
<footer class="tv-foot"><span class="tv-note"></span><button type="button" class="btn tv-dup">${icon('duplicate', 14)}<span>Duplicate</span></button><button type="button" class="btn btn-primary tv-use">Use this template</button></footer>
</div>
</div>`);
  const box = q(scrim, '.tv-box');
  const grid = q(scrim, '.tv-grid');
  const cutsEl = q(scrim, '.tv-cuts');
  const allBtn = q<HTMLButtonElement>(scrim, '.tv-all');
  const soundBtn = q<HTMLButtonElement>(scrim, '.tv-sound');
  const note = q(scrim, '.tv-note');
  setText(q(scrim, '.tv-name'), tpl.name);
  setText(q(scrim, '.tv-desc'), tpl.description ?? '');
  setTitle(q(scrim, '.tv-desc'), tpl.description ?? '');

  const cutIds = tpl.cuts.map((c) => c.id);
  let cut = cutIds[0];
  for (const c of tpl.cuts) {
    const b = el<HTMLButtonElement>(`<button type="button" class="tv-cut" data-cut="${escapeHtml(c.id)}"><b>${escapeHtml(c.id)}</b><span>${c.seconds ? `${c.seconds}s` : ''}</span></button>`);
    b.addEventListener('click', () => setCut(c.id));
    cutsEl.appendChild(b);
  }

  const tiles: Tile[] = [];
  for (const a of aspects) {
    const [w, h] = a.split(':').map(Number);
    const root = el(`<div class="tv-tile" style="--tv-ar:${w / h}">
<div class="tv-tile-head"><b class="tv-asp">${escapeHtml(a)}</b><span class="tv-dev">${escapeHtml(NAMES[a] ?? '')}</span><button type="button" class="icon-btn tv-redo" aria-label="Build ${escapeHtml(a)} again" title="Build again" disabled>${icon('refresh', 14)}</button></div>
<div class="tv-player"></div>
<div class="tv-prog"><i></i></div>
<div class="tv-line"><span class="tv-status"></span><span class="tv-time mono"></span></div>
</div>`);
    const player = createPlayer(q(root, '.tv-player'), { maxHeight: `${height}px` });
    player.setAspect(w, h);
    player.setLoop(true);
    player.setMuted(true);
    if (row.poster) {
      const img = el<HTMLImageElement>('<img class="tv-poster" alt="" decoding="async">');
      img.addEventListener('load', () => root.classList.add('has-poster'));
      img.addEventListener('error', () => img.removeAttribute('src'));
      img.src = `/api/templates/${encodeURIComponent(row.id)}/poster?aspect=${encodeURIComponent(a)}&v=${encodeURIComponent(row.version)}`;
      q(root, '.pl-stage').prepend(img);
    }
    const tile: Tile = { aspect: a, root, player, status: q(root, '.tv-status'), time: q(root, '.tv-time'), bar: q(root, '.tv-prog i'), redo: q<HTMLButtonElement>(root, '.tv-redo'), state: 'queued', result: null };
    tile.redo.addEventListener('click', () => {
      cache.delete(keyOf(tile));
      const my = gen;
      enqueue(() => buildOne(tile, my));
    });
    player.events.on('loaded', () => root.classList.add('is-live'));
    player.events.on('frame', ({ frame, total, fps }) => setText(tile.time, `${secs(frame, fps)} / ${secs(total, fps)} s`));
    player.events.on('state', ({ state }) => {
      if (state === 'playing' && !together) for (const o of tiles) if (o !== tile && o.player.playing()) o.player.pause();
      syncButtons();
    });
    tiles.push(tile);
    grid.appendChild(root);
  }

  let gen = 0;
  let active: string | null = null;
  let chain: Promise<void> = Promise.resolve();
  let autoDone = false;
  let together = false;
  let sound = false;
  let closed = false;
  const cache = new Map<string, PreviewResult>();
  const keyOf = (t: Tile): string => `${source}|${cut}|${t.aspect}`;
  const enqueue = (fn: () => Promise<void>): void => {
    chain = chain.then(fn).catch(() => undefined);
  };

  const kitData = (): Kit | null => (source === 'kit' ? store.state.kit : sampleKit);
  const kitId = (): string => (source === 'kit' ? (store.state.kitId as string) : SAMPLE);
  const pickTrack = (): string | undefined => kitData()?.music.find((m) => m.beds?.[cut])?.id;

  const setTile = (t: Tile, state: TileState, text = '', p = 0): void => {
    t.state = state;
    const label = state === 'queued' ? 'Waiting' : state === 'building' ? `Building ${Math.round(p * 100)}%` : state === 'loading' ? 'Loading the film' : state === 'ready' ? (t.result?.bed_url ? 'Ready' : 'Ready, no music') : text;
    setText(t.status, label);
    setTitle(t.status, state === 'error' ? text : '');
    setClass(t.status, 'is-error', state === 'error');
    setStyleVar(t.bar, '--p', String(state === 'building' ? p : state === 'queued' ? 0 : 1));
    setClass(t.root, 'is-busy', state === 'building' || state === 'loading');
    setDisabled(t.redo, state !== 'ready' && state !== 'error');
    if (state !== 'ready') setText(t.time, '');
    syncButtons();
  };

  const lead = (): number => tiles.findIndex((t) => t.state === 'ready');
  const applyMute = (): void => {
    const l = lead();
    tiles.forEach((t, i) => t.player.setMuted(!sound || (together && i !== l)));
  };

  function syncButtons(): void {
    const ready = tiles.some((t) => t.state === 'ready');
    const playing = tiles.some((t) => t.player.playing());
    const pending = tiles.some((t) => t.state === 'queued' || t.state === 'building' || t.state === 'loading');
    const bed = tiles.some((t) => t.result?.bed_url);
    setText(q(allBtn, '.tv-all-text'), playing ? 'Pause all' : 'Play all');
    setDisabled(allBtn, !ready);
    setDisabled(soundBtn, !bed && !pending);
    setTitle(soundBtn, !bed && !pending ? 'This cut has no music in the kit' : sound ? 'Sound on' : 'Sound off');
    soundBtn.setAttribute('aria-pressed', String(sound));
    setClass(soundBtn, 'is-active', sound);
    const ic = q(soundBtn, '.tv-sound-icon');
    const want = sound ? 'volume' : 'mute';
    if (ic.dataset.i !== want) {
      ic.dataset.i = want;
      ic.innerHTML = icon(want, 14);
    }
  }

  const show = async (t: Tile, res: PreviewResult, my: number): Promise<void> => {
    setTile(t, 'loading');
    await t.player.load(res);
    if (my !== gen) return;
    if (t.player.result() !== res) {
      setTile(t, 'error', 'The preview did not load');
      return;
    }
    t.result = res;
    setTile(t, 'ready');
    applyMute();
    if (!autoDone) {
      autoDone = true;
      if (!tiles.some((o) => o.player.playing())) t.player.play();
    }
  };

  const buildOne = async (t: Tile, my: number): Promise<void> => {
    if (my !== gen) return;
    const hit = cache.get(keyOf(t));
    if (hit) {
      void show(t, hit, my);
      return;
    }
    setTile(t, 'building');
    try {
      const r = await client.post<{ id?: string; job?: string }>('/api/preview', { kit: kitId(), template: row.id, cut, aspect: t.aspect, track: pickTrack() });
      const jid = r.id ?? r.job;
      if (!jid) throw new Error('the engine did not return a job');
      active = jid;
      const off = store.jobs.watch(jid, (j) => {
        if (my === gen && t.state === 'building') setTile(t, 'building', '', j.progress ?? 0);
      });
      const job = await store.jobs.wait(jid, () => client.get<Job>(`/api/jobs/${encodeURIComponent(jid)}`));
      off();
      if (active === jid) active = null;
      if (my !== gen) return;
      if (job.state === 'done' && job.result) {
        const res = job.result as unknown as PreviewResult;
        cache.set(keyOf(t), res);
        void show(t, res, my);
      } else setTile(t, 'error', job.error || job.message || 'The preview did not build');
    } catch (e) {
      if (my === gen) setTile(t, 'error', e instanceof Error ? e.message : String(e));
    }
  };

  const startAll = (): void => {
    gen += 1;
    const my = gen;
    autoDone = false;
    together = false;
    if (active) void store.cancelJob(active).catch(() => undefined);
    active = null;
    for (const t of tiles) {
      t.player.clear();
      t.result = null;
      t.root.classList.remove('is-live');
      setTile(t, 'queued');
    }
    applyMute();
    if (!box.contains(document.activeElement)) box.focus({ preventScroll: true });
    enqueue(async () => {
      for (const t of tiles) {
        if (my !== gen) return;
        await buildOne(t, my);
      }
    });
  };

  const paintCuts = (): void => {
    for (const b of qa<HTMLButtonElement>(cutsEl, '.tv-cut')) setClass(b, 'is-active', b.dataset.cut === cut);
  };

  function setCut(id: string): void {
    if (id === cut) return;
    cut = id;
    paintCuts();
    startAll();
  }

  const step = (d: number): void => {
    const i = cutIds.indexOf(cut) + d;
    if (i >= 0 && i < cutIds.length) setCut(cutIds[i]);
  };

  const paintNote = (): void => {
    const name = activeKit?.name || store.state.kitId || '';
    if (source === 'kit') setText(note, `Built from ${name}`);
    else if (activeKit && !ownSample) setText(note, `Built from the FormPromo sample kit; ${name} is missing ${opts.miss.slice(0, 4).join(', ')}`);
    else setText(note, 'Built from the FormPromo sample kit. Pick a kit to see it with your own material.');
    setTitle(note, note.textContent ?? '');
  };

  if (activeKit && !ownSample) {
    const seg = segmented<'kit' | 'sample'>([{ value: 'kit', label: (activeKit.name || activeKit.id).slice(0, 18), title: kitFits ? activeKit.name : `${activeKit.name} is missing ${opts.miss.join(', ')}` }, { value: 'sample', label: 'Sample kit' }], (v) => {
      if (v === source) return;
      void (async () => {
        if (v === 'sample' && !sampleKit) {
          try {
            sampleKit = await client.get<Kit>(`/api/kits/${SAMPLE}`);
          } catch {
            sampleKit = null;
          }
        }
        if (closed) return;
        source = v;
        seg.set(v);
        paintNote();
        startAll();
      })();
    }, 'Build from');
    seg.set(source);
    seg.enable(kitFits ? null : ['sample']);
    q(scrim, '.tv-src').appendChild(seg.el);
  }

  allBtn.addEventListener('click', () => {
    if (tiles.some((t) => t.player.playing())) {
      together = false;
      for (const t of tiles) t.player.pause();
      applyMute();
      return;
    }
    together = true;
    applyMute();
    for (const t of tiles) {
      if (t.state !== 'ready') continue;
      t.player.seek(0);
      t.player.play();
    }
  });
  soundBtn.addEventListener('click', () => {
    sound = !sound;
    applyMute();
    syncButtons();
  });

  const release = holdOverlay();
  const close = (): void => {
    if (closed) return;
    closed = true;
    gen += 1;
    if (active) void store.cancelJob(active).catch(() => undefined);
    for (const t of tiles) t.player.dispose();
    document.removeEventListener('keydown', onKey, true);
    scrim.remove();
    release();
    closeCurrent = null;
    lastFocus?.focus?.({ preventScroll: true });
  };
  closeCurrent = close;

  q(scrim, '.tv-close').addEventListener('click', close);
  q(scrim, '.tv-use').addEventListener('click', () => {
    close();
    opts.use();
  });
  q(scrim, '.tv-dup').addEventListener('click', () => {
    close();
    opts.duplicate();
  });
  scrim.addEventListener('pointerdown', (e) => {
    if (e.target === scrim) close();
  });
  const onKey = (e: KeyboardEvent): void => {
    const t = e.target as HTMLElement;
    if (!scrim.contains(t) && document.querySelector('#overlay-root > .scrim:not(.tv):not([hidden])')) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey && t.tagName !== 'INPUT' && t.tagName !== 'SELECT') {
      e.preventDefault();
      e.stopPropagation();
      step(e.key === 'ArrowRight' ? 1 : -1);
    } else if (e.key === 'Tab') {
      const list = qa<HTMLElement>(box, 'button:not(:disabled), [tabindex="0"], input:not(:disabled)').filter((n) => n.offsetParent !== null);
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      const at = document.activeElement;
      if (!box.contains(at) || (e.shiftKey && (at === first || at === box))) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (!e.shiftKey && at === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };
  document.addEventListener('keydown', onKey, true);

  paintNote();
  paintCuts();
  syncButtons();
  document.getElementById('overlay-root')?.appendChild(scrim);
  (tiles[0] ? q(tiles[0].root, '.pl') : box).focus({ preventScroll: true });
  startAll();
}

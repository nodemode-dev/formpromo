import '../styles/player.css';
import { Emitter } from '../engine/events';
import { timecode } from '../engine/timing';
import type { PreviewResult } from '../engine/types';
import { hideBrowserMenu } from './browser-menu';
import { delayedIndicator, el, mountOnce, patchList, q, setAttr, setClass, setDisabled, setHidden, setHtml, setStyleVar, setText } from './dom';
import { icon } from './icons';
import { signedStage } from '../engine/signed-url';

interface FilmWindow extends Window {
  seekToFrame?: (f: number) => Promise<void>;
  filmReady?: Promise<unknown>;
  FILM_FRAMES?: number;
}

export type PlayerState = 'empty' | 'loading' | 'paused' | 'playing' | 'error';

export interface PlayerEvents {
  frame: { frame: number; total: number; fps: number };
  state: { state: PlayerState; message?: string };
  loaded: PreviewResult;
}

export interface PlayerOptions {
  maxHeight?: string;
  emptyText?: string;
}

export interface Player {
  readonly events: Emitter<PlayerEvents>;
  load(result: PreviewResult): Promise<void>;
  clear(): void;
  play(): void;
  pause(): void;
  toggle(): void;
  seek(frame: number): void;
  frame(): number;
  total(): number;
  setBusy(on: boolean): void;
  setAspect(width: number, height: number): void;
  result(): PreviewResult | null;
  playing(): boolean;
  setError(message: string | null): void;
  setLoop(on: boolean): void;
  setMuted(on: boolean): void;
  dispose(): void;
}

interface Tick {
  id: string;
  p: number;
  kind: 'shot' | 'marker';
  label: string;
}

const LOAD_TIMEOUT = 60000;
const NO_FILM_TIMEOUT = 5000;

function frameReady(frame: HTMLIFrameElement, src: string): Promise<FilmWindow> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('The preview took too long to load')), LOAD_TIMEOUT);
    frame.onload = () => {
      const win = frame.contentWindow as FilmWindow | null;
      if (!win) {
        window.clearTimeout(timer);
        reject(new Error('The preview did not open'));
        return;
      }
      const started = performance.now();
      const wait = (): void => {
        let ready: Promise<unknown> | undefined;
        let seekable = false;
        try {
          ready = win.filmReady;
          seekable = !!win.seekToFrame;
        } catch {
          ready = undefined;
        }
        const waited = performance.now() - started;
        if (ready && seekable) {
          void Promise.resolve(ready).then(() => {
            window.clearTimeout(timer);
            resolve(win);
          }, (e) => {
            window.clearTimeout(timer);
            reject(e instanceof Error ? e : new Error('The preview failed to prepare'));
          });
        } else if (waited > (ready === undefined ? NO_FILM_TIMEOUT : LOAD_TIMEOUT)) {
          window.clearTimeout(timer);
          reject(new Error('The preview page has no film in it'));
        } else requestAnimationFrame(wait);
      };
      wait();
    };
    frame.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error('The preview could not be loaded'));
    };
    frame.src = src;
  });
}

export function createPlayer(host: HTMLElement, opts: PlayerOptions = {}): Player {
  mountOnce(
    host,
    `<div class="pl" tabindex="0">
<div class="pl-stage">
<iframe class="pl-frame" title="Preview" tabindex="-1"></iframe>
<iframe class="pl-frame" title="Preview" tabindex="-1"></iframe>
<div class="pl-empty"><span class="pl-empty-icon">${icon('preview', 28)}</span><span class="pl-empty-text"></span></div>
<div class="pl-busy pending">${icon('spinner', 18)}<span>Building the preview</span></div>
<div class="pl-error" hidden></div>
</div>
<div class="pl-bar">
<button type="button" class="icon-btn pl-play" aria-label="Play" data-html-key="play" disabled>${icon('play', 16)}</button>
<button type="button" class="icon-btn pl-back" aria-label="Back to start" disabled>${icon('skipBack', 16)}</button>
<span class="pl-time tabular mono">00:00:00 / 00:00:00</span>
<div class="pl-scrub"><div class="pl-ticks"></div><input class="range pl-range" type="range" min="0" max="0" step="1" value="0" aria-label="Position" disabled></div>
<button type="button" class="icon-btn pl-loop" aria-label="Loop" aria-pressed="false" disabled>${icon('loop', 16)}</button>
<button type="button" class="icon-btn pl-mute" aria-label="Mute" aria-pressed="false" data-html-key="volume" disabled>${icon('volume', 16)}</button>
</div>
<audio class="pl-audio" preload="auto"></audio>
</div>`,
  );
  if (opts.maxHeight) setStyleVar(host, '--pl-maxh', opts.maxHeight);
  const root = q(host, '.pl');
  const stage = q(root, '.pl-stage');
  const frames = Array.from(root.querySelectorAll<HTMLIFrameElement>('.pl-frame'));
  for (const frame of frames) {
    frame.addEventListener('load', () => {
      const page = frame.contentDocument;
      if (page) hideBrowserMenu(page);
    });
  }
  const emptyEl = q(root, '.pl-empty');
  const busyEl = q(root, '.pl-busy');
  const errorEl = q(root, '.pl-error');
  const playBtn = q<HTMLButtonElement>(root, '.pl-play');
  const backBtn = q<HTMLButtonElement>(root, '.pl-back');
  const loopBtn = q<HTMLButtonElement>(root, '.pl-loop');
  const muteBtn = q<HTMLButtonElement>(root, '.pl-mute');
  const timeEl = q(root, '.pl-time');
  const range = q<HTMLInputElement>(root, '.pl-range');
  const ticksEl = q(root, '.pl-ticks');
  const audio = q<HTMLAudioElement>(root, '.pl-audio');
  setText(q(root, '.pl-empty-text'), opts.emptyText ?? 'Nothing is built yet');

  const events = new Emitter<PlayerEvents>();
  let front = 0;
  let win: FilmWindow | null = null;
  let result: PreviewResult | null = null;
  let total = 0;
  let fps = 30;
  let shown = -1;
  let want = -1;
  let pumping = false;
  let playing = false;
  let loop = false;
  let raf = 0;
  let t0 = 0;
  let loadSeq = 0;
  let state: PlayerState = 'empty';
  let hasBed = false;
  let stopBusy: (() => void) | null = null;
  let ro: ResizeObserver | null = null;

  const setState = (s: PlayerState, message?: string): void => {
    state = s;
    events.emit('state', { state: s, message });
    setHidden(emptyEl, s !== 'empty');
    const idle = s === 'empty' || s === 'error';
    for (const b of [playBtn, backBtn, loopBtn, muteBtn, range]) setDisabled(b, idle || !result);
  };

  const readout = (f: number): void => {
    setText(timeEl, `${timecode(f, fps)} / ${timecode(total, fps)}`);
    if (document.activeElement !== range && Number(range.value) !== f) range.value = String(f);
  };

  const fit = (): void => {
    const w = stage.clientWidth;
    const sw = result?.width || 1920;
    const sh = result?.height || 1080;
    const s = w / sw;
    for (const f of frames) {
      setStyleVar(f, 'width', `${sw}px`);
      setStyleVar(f, 'height', `${sh}px`);
      setStyleVar(f, 'transform', `scale(${s})`);
    }
  };

  ro = new ResizeObserver(fit);
  ro.observe(stage);

  const pump = async (): Promise<void> => {
    if (pumping || !win) return;
    pumping = true;
    try {
      while (want >= 0 && want !== shown && win) {
        const f = want;
        try {
          await win.seekToFrame?.(f);
        } catch (e) {
          console.warn('[formpromo] seek failed', e);
        }
        shown = f;
        readout(f);
        events.emit('frame', { frame: f, total, fps });
      }
    } finally {
      pumping = false;
    }
  };

  const seek = (frame: number): void => {
    if (!result) return;
    const f = Math.max(0, Math.min(total - 1, Math.round(frame)));
    want = f;
    if (hasBed && Math.abs(audio.currentTime - f / fps) > 0.02) audio.currentTime = f / fps;
    t0 = performance.now() - (f / fps) * 1000;
    void pump();
  };

  const tick = (now: number): void => {
    if (!playing) return;
    const secs = hasBed && !audio.paused && audio.readyState > 1 ? audio.currentTime : (now - t0) / 1000;
    const f = Math.floor(secs * fps);
    if (f >= total - 1) {
      if (loop) {
        seek(0);
        if (hasBed) void audio.play().catch(() => undefined);
      } else {
        want = total - 1;
        void pump();
        pause(false);
        return;
      }
    } else if (f !== want) {
      want = f;
      void pump();
    }
    raf = requestAnimationFrame(tick);
  };

  function pause(sync = true): void {
    if (!playing) return;
    playing = false;
    cancelAnimationFrame(raf);
    audio.pause();
    if (sync && hasBed && total > 0 && audio.readyState > 1) {
      const stop = Math.max(0, Math.min(total - 1, Math.round(audio.currentTime * fps)));
      if (stop !== want) {
        want = stop;
        void pump();
      }
    }
    setHtml(playBtn, icon('play', 16), 'play');
    setAttr(playBtn, 'aria-label', 'Play');
    if (state === 'playing') setState('paused');
  }

  function play(): void {
    if (!result || playing) return;
    if (want >= total - 1) seek(0);
    playing = true;
    t0 = performance.now() - (Math.max(0, want) / fps) * 1000;
    if (hasBed) {
      audio.currentTime = Math.max(0, want) / fps;
      void audio.play().catch(() => undefined);
    }
    setHtml(playBtn, icon('pause', 16), 'pause');
    setAttr(playBtn, 'aria-label', 'Pause');
    setState('playing');
    raf = requestAnimationFrame(tick);
  }

  const drawTicks = (r: PreviewResult): void => {
    const span = Math.max(1, r.frames - 1);
    const list: Tick[] = [
      ...r.shots.map((s) => ({ id: `s:${s.id}`, p: s.start / span, kind: 'shot' as const, label: s.id })),
      ...Object.entries(r.markers ?? {}).map(([name, at]) => ({ id: `m:${name}`, p: at / span, kind: 'marker' as const, label: name })),
    ].filter((t) => t.p >= 0 && t.p <= 1);
    patchList(ticksEl, list, {
      key: (t) => t.id,
      create: () => el('<i class="pl-tick"></i>'),
      update: (n, t) => {
        setStyleVar(n, '--p', `${(t.p * 100).toFixed(3)}%`);
        setAttr(n, 'data-kind', t.kind);
        setAttr(n, 'title', t.label);
      },
    });
  };

  playBtn.addEventListener('click', () => (playing ? pause() : play()));
  backBtn.addEventListener('click', () => seek(0));
  loopBtn.addEventListener('click', () => api.setLoop(!loop));
  muteBtn.addEventListener('click', () => api.setMuted(!audio.muted));
  range.addEventListener('input', () => seek(Number(range.value)));
  root.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    if (t.tagName === 'INPUT' && t !== range) return;
    if (e.code === 'Space') {
      e.preventDefault();
      playing ? pause() : play();
    } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      e.preventDefault();
      seek(Math.max(0, want) + (e.code === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 10 : 1));
    }
  });

  const api: Player = {
    events,
    async load(next) {
      const seq = ++loadSeq;
      const back = frames[1 - front];
      setState(result ? state : 'loading');
      try {
        const base = signedStage(next.base);
        const w = await frameReady(back, `${base}${next.entry || 'film.html'}`);
        if (seq !== loadSeq) return;
        const wasPlaying = playing;
        const keep = Math.max(0, want);
        pause();
        win = w;
        result = next;
        total = next.frames;
        fps = next.fps || 30;
        hasBed = !!next.bed_url;
        if (hasBed) {
          const bed = `${base}${next.bed_url}`;
          if (audio.getAttribute('src') !== bed) audio.src = bed;
        } else {
          audio.removeAttribute('src');
          audio.load();
        }
        setStyleVar(host, '--pl-ar', String(next.width / next.height));
        range.max = String(Math.max(0, total - 1));
        drawTicks(next);
        shown = -1;
        want = Math.min(keep, total - 1);
        await w.seekToFrame?.(want);
        shown = want;
        frames[front].classList.remove('is-front');
        back.classList.add('is-front');
        front = 1 - front;
        fit();
        readout(want);
        setHidden(errorEl, true);
        setState('paused');
        events.emit('loaded', next);
        events.emit('frame', { frame: want, total, fps });
        if (wasPlaying) play();
      } catch (e) {
        if (seq !== loadSeq) return;
        setHidden(errorEl, false);
        setText(errorEl, e instanceof Error ? e.message : String(e));
        setState(result ? 'paused' : 'error', e instanceof Error ? e.message : String(e));
      }
    },
    clear() {
      loadSeq += 1;
      pause();
      result = null;
      win = null;
      total = 0;
      shown = want = -1;
      for (const f of frames) {
        f.classList.remove('is-front');
        f.removeAttribute('src');
      }
      audio.removeAttribute('src');
      range.max = '0';
      range.value = '0';
      patchList(ticksEl, [], { key: () => '', create: () => el('<i></i>'), update: () => undefined });
      setText(timeEl, '00:00:00 / 00:00:00');
      setHidden(errorEl, true);
      setState('empty');
    },
    play,
    pause,
    toggle: () => (playing ? pause() : play()),
    seek,
    frame: () => Math.max(0, want),
    total: () => total,
    setBusy(on) {
      if (on && !stopBusy) {
        stopBusy = delayedIndicator(() => busyEl.classList.add('is-shown'), () => busyEl.classList.remove('is-shown'));
      } else if (!on && stopBusy) {
        stopBusy();
        stopBusy = null;
      }
    },
    setAspect(width, height) {
      if (width > 0 && height > 0) setStyleVar(host, '--pl-ar', String(width / height));
    },
    result: () => result,
    playing: () => playing,
    setError(message) {
      setHidden(errorEl, message === null);
      if (message !== null) setText(errorEl, message);
      setHidden(emptyEl, message !== null || state !== 'empty');
    },
    setLoop(on) {
      loop = on;
      setAttr(loopBtn, 'aria-pressed', String(on));
      setClass(loopBtn, 'is-active', on);
    },
    setMuted(on) {
      audio.muted = on;
      setAttr(muteBtn, 'aria-pressed', String(on));
      setHtml(muteBtn, icon(on ? 'mute' : 'volume', 16), on ? 'mute' : 'volume');
      setClass(muteBtn, 'is-active', on);
    },
    dispose() {
      loadSeq += 1;
      pause();
      ro?.disconnect();
      ro = null;
      audio.removeAttribute('src');
      host.replaceChildren();
    },
  };
  setState('empty');
  return api;
}

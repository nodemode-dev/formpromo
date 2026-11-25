import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPlayer, type Player } from '@src/ui/player';
import type { PreviewResult } from '@src/engine/types';

interface FakeFilm {
  filmReady?: Promise<unknown>;
  seekToFrame?: (f: number) => Promise<void>;
}

const films = new Map<string, FakeFilm>();
const protoSrc = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'src');
const protoWin = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'contentWindow');
const srcOf = new WeakMap<object, string>();

const result = (patch: Partial<PreviewResult> = {}): PreviewResult => ({
  key: 'k',
  base: '/b/',
  entry: 'film.html',
  frames: 90,
  fps: 30,
  width: 1920,
  height: 1080,
  markers: {},
  bed_url: null,
  shots: [],
  claims_under_check: [],
  notes: [],
  ...patch,
});

const readyFilm = (seek = vi.fn().mockResolvedValue(undefined)): FakeFilm & { seekToFrame: ReturnType<typeof vi.fn> } => ({ filmReady: Promise.resolve(), seekToFrame: seek });

let host: HTMLElement;
let player: Player;

const one = <T extends HTMLElement = HTMLElement>(sel: string): T => host.querySelector(sel) as T;

const settle = async (): Promise<void> => {
  await vi.advanceTimersByTimeAsync(50);
};

const loadFilm = async (res = result(), film: FakeFilm = readyFilm()): Promise<FakeFilm> => {
  films.set(`${res.base}${res.entry || 'film.html'}`, film);
  const p = player.load(res);
  await settle();
  await p;
  return film;
};

const press = (target: Element, init: KeyboardEventInit): KeyboardEvent => {
  const e = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(e);
  return e;
};

beforeEach(() => {
  vi.useFakeTimers();
  films.clear();
  Object.defineProperty(HTMLIFrameElement.prototype, 'src', {
    configurable: true,
    get() {
      return srcOf.get(this) ?? '';
    },
    set(v: string) {
      srcOf.set(this, v);
      setTimeout(() => (this as HTMLIFrameElement).onload?.(new Event('load')), 0);
    },
  });
  Object.defineProperty(HTMLIFrameElement.prototype, 'contentWindow', {
    configurable: true,
    get() {
      return films.get(srcOf.get(this) ?? '') ?? null;
    },
  });
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} unobserve(): void {} });
  host = document.createElement('div');
  player = createPlayer(host);
});

afterEach(() => {
  player.dispose();
  vi.unstubAllGlobals();
  if (protoSrc) Object.defineProperty(HTMLIFrameElement.prototype, 'src', protoSrc);
  else delete (HTMLIFrameElement.prototype as unknown as Record<string, unknown>).src;
  if (protoWin) Object.defineProperty(HTMLIFrameElement.prototype, 'contentWindow', protoWin);
  else delete (HTMLIFrameElement.prototype as unknown as Record<string, unknown>).contentWindow;
  vi.useRealTimers();
  document.body.innerHTML = '';
});


describe('empty player', () => {
  it('starts empty with every control disabled and the empty text visible', () => {
    expect(player.result()).toBeNull();
    expect(player.playing()).toBe(false);
    expect(player.total()).toBe(0);
    expect(player.frame()).toBe(0);
    for (const sel of ['.pl-play', '.pl-back', '.pl-loop', '.pl-mute', '.pl-range']) expect(one<HTMLButtonElement>(sel).disabled, sel).toBe(true);
    expect(one('.pl-empty').hidden).toBe(false);
    expect(one('.pl-empty-text').textContent.length).toBeGreaterThan(0);
  });

  it('uses the empty text it was given', () => {
    const other = document.createElement('div');
    const p = createPlayer(other, { emptyText: 'Build something first' });
    expect(other.querySelector('.pl-empty-text')?.textContent).toBe('Build something first');
    p.dispose();
  });

  it('applies the maximum height as a host variable', () => {
    const other = document.createElement('div');
    const p = createPlayer(other, { maxHeight: '240px' });
    expect(other.style.getPropertyValue('--pl-maxh')).toBe('240px');
    p.dispose();
  });

  it('refuses to build into a host that already has content', () => {
    const busy = document.createElement('div');
    busy.innerHTML = '<p>taken</p>';
    expect(() => createPlayer(busy)).toThrow(/already rendered/);
  });

  it('ignores seek, play and toggle before anything is loaded', () => {
    player.seek(10);
    player.play();
    player.toggle();
    expect(player.playing()).toBe(false);
    expect(player.frame()).toBe(0);
  });

  it('sets the aspect ratio only for positive sizes', () => {
    player.setAspect(16, 9);
    expect(Number(host.style.getPropertyValue('--pl-ar'))).toBeCloseTo(16 / 9, 5);
    player.setAspect(0, 9);
    player.setAspect(16, -1);
    expect(Number(host.style.getPropertyValue('--pl-ar'))).toBeCloseTo(16 / 9, 5);
  });
});

describe('loading', () => {
  it('loads a film, reports the loaded and frame events and enables the controls', async () => {
    const loaded = vi.fn();
    const frame = vi.fn();
    const states: string[] = [];
    player.events.on('loaded', loaded);
    player.events.on('frame', frame);
    player.events.on('state', (s) => states.push(s.state));
    const res = result();
    await loadFilm(res);
    expect(loaded).toHaveBeenCalledWith(res);
    expect(frame).toHaveBeenCalledWith({ frame: 0, total: 90, fps: 30 });
    expect(states).toEqual(['loading', 'paused']);
    expect(player.result()).toBe(res);
    expect(player.total()).toBe(90);
    expect(one<HTMLButtonElement>('.pl-play').disabled).toBe(false);
    expect(one('.pl-empty').hidden).toBe(true);
  });

  it('loads the entry page from the base and falls back to film.html', async () => {
    const film = readyFilm();
    await loadFilm(result({ base: '/preview/abc/', entry: '' }), film);
    expect(player.result()?.base).toBe('/preview/abc/');
    expect(film.seekToFrame).toHaveBeenCalledWith(0);
  });

  it('sizes the range to the last frame and shows the time readout', async () => {
    await loadFilm(result({ frames: 150, fps: 30 }));
    expect(one<HTMLInputElement>('.pl-range').max).toBe('149');
    expect(one('.pl-time').textContent).toBe('00:00:00 / 00:05:00');
  });

  it('sets the host aspect ratio from the result size', async () => {
    await loadFilm(result({ width: 1080, height: 1920 }));
    expect(Number(host.style.getPropertyValue('--pl-ar'))).toBeCloseTo(1080 / 1920, 5);
  });

  it('draws one tick for each shot and marker within the film', async () => {
    await loadFilm(result({
      frames: 101,
      shots: [{ id: 'a', scene: 's', type: 't', start: 0, frames: 50 }, { id: 'b', scene: 's', type: 't', start: 50, frames: 51 }, { id: 'late', scene: 's', type: 't', start: 500, frames: 1 }],
      markers: { drop: 25, nowhere: -10 },
    }));
    const ticks = Array.from(host.querySelectorAll<HTMLElement>('.pl-tick'));
    expect(ticks.map((t) => t.getAttribute('title')).sort()).toEqual(['a', 'b', 'drop']);
    const at = (title: string): string | undefined => ticks.find((t) => t.getAttribute('title') === title)?.style.getPropertyValue('--p');
    expect(at('a')).toBe('0.000%');
    expect(at('b')).toBe('50.000%');
    expect(at('drop')).toBe('25.000%');
    expect(ticks.find((t) => t.getAttribute('title') === 'drop')?.getAttribute('data-kind')).toBe('marker');
  });

  it('keeps the position across a reload and clamps it to the new length', async () => {
    await loadFilm(result({ frames: 90 }));
    player.seek(60);
    await settle();
    const next = readyFilm();
    await loadFilm(result({ key: 'k2', frames: 40, base: '/c/' }), next);
    expect(player.frame()).toBe(39);
    expect(next.seekToFrame).toHaveBeenCalledWith(39);
  });

  it('fails with the film missing message when the page never offers a film', async () => {
    const res = result();
    films.set('/b/film.html', {});
    const failed = vi.fn();
    player.events.on('state', (s) => s.state === 'error' && failed(s.message));
    const p = player.load(res);
    await vi.advanceTimersByTimeAsync(6000);
    await p;
    expect(failed).toHaveBeenCalledWith('The preview page has no film in it');
    expect(one('.pl-error').hidden).toBe(false);
    expect(one('.pl-error').textContent).toBe('The preview page has no film in it');
    expect(player.result()).toBeNull();
    expect(one<HTMLButtonElement>('.pl-play').disabled).toBe(true);
  });

  it('fails when the film window is not reachable', async () => {
    const failed = vi.fn();
    player.events.on('state', (s) => s.state === 'error' && failed(s.message));
    const p = player.load(result());
    await vi.advanceTimersByTimeAsync(100);
    await p;
    expect(failed).toHaveBeenCalledWith('The preview did not open');
  });

  it('reports the reason when the film fails to prepare', async () => {
    films.set('/b/film.html', { get filmReady() { return Promise.reject(new Error('fonts missing')); }, seekToFrame: vi.fn() });
    const p = player.load(result());
    await vi.advanceTimersByTimeAsync(100);
    await p;
    expect(one('.pl-error').textContent).toBe('fonts missing');
    expect(player.result()).toBeNull();
  });

  it('keeps the earlier film paused and shows the error when a reload fails', async () => {
    const first = result();
    await loadFilm(first);
    films.set('/c/film.html', { get filmReady() { return Promise.reject(new Error('broken')); }, seekToFrame: vi.fn() });
    const p = player.load(result({ base: '/c/' }));
    await vi.advanceTimersByTimeAsync(100);
    await p;
    expect(player.result()).toBe(first);
    expect(one('.pl-error').textContent).toBe('broken');
    expect(one<HTMLButtonElement>('.pl-play').disabled).toBe(false);
  });

  it('gives up on a film that never becomes ready after sixty seconds', async () => {
    films.set('/b/film.html', { filmReady: new Promise(() => undefined), seekToFrame: vi.fn() });
    const p = player.load(result());
    await vi.advanceTimersByTimeAsync(59000);
    expect(player.result()).toBeNull();
    expect(one('.pl-error').hidden).toBe(true);
    await vi.advanceTimersByTimeAsync(2000);
    await p;
    expect(one('.pl-error').textContent).toBe('The preview took too long to load');
  });

  it('ignores a superseded load that settles late', async () => {
    films.set('/old/film.html', { filmReady: new Promise(() => undefined), seekToFrame: vi.fn() });
    const slow = player.load(result({ base: '/old/' }));
    const second = result({ base: '/new/' });
    films.set('/new/film.html', readyFilm());
    const fast = player.load(second);
    await vi.advanceTimersByTimeAsync(100);
    await fast;
    await vi.advanceTimersByTimeAsync(70000);
    await slow;
    expect(player.result()).toBe(second);
    expect(one('.pl-error').hidden).toBe(true);
  });
});

describe('seeking', () => {
  it('seeks the film to a frame and reports it', async () => {
    const film = await loadFilm() as ReturnType<typeof readyFilm>;
    const frames: number[] = [];
    player.events.on('frame', (f) => frames.push(f.frame));
    player.seek(30);
    await settle();
    expect(film.seekToFrame).toHaveBeenLastCalledWith(30);
    expect(player.frame()).toBe(30);
    expect(frames).toEqual([30]);
    expect(one('.pl-time').textContent).toBe('00:01:00 / 00:03:00');
    expect(one<HTMLInputElement>('.pl-range').value).toBe('30');
  });

  it('clamps below zero and above the last frame and rounds fractions', async () => {
    await loadFilm();
    player.seek(-20);
    expect(player.frame()).toBe(0);
    player.seek(5000);
    expect(player.frame()).toBe(89);
    player.seek(10.6);
    expect(player.frame()).toBe(11);
  });

  it('seeks only to the latest frame when requests pile up', async () => {
    const film = await loadFilm() as ReturnType<typeof readyFilm>;
    film.seekToFrame.mockClear();
    player.seek(10);
    player.seek(20);
    player.seek(40);
    await settle();
    const asked = film.seekToFrame.mock.calls.map((c) => c[0]);
    expect(asked[asked.length - 1]).toBe(40);
    expect(asked).not.toContain(20);
  });

  it('survives a film that throws while seeking', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const film = await loadFilm() as ReturnType<typeof readyFilm>;
    film.seekToFrame.mockRejectedValue(new Error('boom'));
    player.seek(12);
    await settle();
    expect(player.frame()).toBe(12);
    expect(warn).toHaveBeenCalled();
  });

  it('moves with the range slider and the back button', async () => {
    await loadFilm();
    const range = one<HTMLInputElement>('.pl-range');
    range.value = '45';
    range.dispatchEvent(new Event('input', { bubbles: true }));
    expect(player.frame()).toBe(45);
    one<HTMLButtonElement>('.pl-back').click();
    expect(player.frame()).toBe(0);
  });

  it('steps one frame with the arrow keys and ten with shift', async () => {
    await loadFilm();
    const root = one('.pl');
    player.seek(20);
    press(root, { code: 'ArrowRight' });
    expect(player.frame()).toBe(21);
    press(root, { code: 'ArrowLeft' });
    press(root, { code: 'ArrowLeft' });
    expect(player.frame()).toBe(19);
    press(root, { code: 'ArrowRight', shiftKey: true });
    expect(player.frame()).toBe(29);
    press(root, { code: 'ArrowLeft', shiftKey: true });
    press(root, { code: 'ArrowLeft', shiftKey: true });
    press(root, { code: 'ArrowLeft', shiftKey: true });
    expect(player.frame()).toBe(0);
  });

  it('leaves keys alone when typing in another input', async () => {
    await loadFilm();
    const stray = document.createElement('input');
    one('.pl').appendChild(stray);
    player.seek(20);
    const e = press(stray, { code: 'ArrowRight' });
    expect(e.defaultPrevented).toBe(false);
    expect(player.frame()).toBe(20);
  });
});

describe('playback', () => {
  it('plays on the clock and pauses at the end of the film', async () => {
    await loadFilm(result({ frames: 61, fps: 30 }));
    const states: string[] = [];
    player.events.on('state', (s) => states.push(s.state));
    player.play();
    expect(player.playing()).toBe(true);
    expect(one('.pl-play').getAttribute('aria-label')).toBe('Pause');
    await vi.advanceTimersByTimeAsync(1000);
    expect(player.frame()).toBeGreaterThan(20);
    expect(player.frame()).toBeLessThan(40);
    await vi.advanceTimersByTimeAsync(3000);
    expect(player.playing()).toBe(false);
    expect(player.frame()).toBe(60);
    expect(states).toEqual(['playing', 'paused']);
    expect(one('.pl-play').getAttribute('aria-label')).toBe('Play');
  });

  it('pauses on request and stays where it is', async () => {
    await loadFilm(result({ frames: 300, fps: 30 }));
    player.play();
    await vi.advanceTimersByTimeAsync(500);
    player.pause();
    const at = player.frame();
    expect(player.playing()).toBe(false);
    await vi.advanceTimersByTimeAsync(2000);
    expect(player.frame()).toBe(at);
  });

  it('toggles between play and pause', async () => {
    await loadFilm(result({ frames: 300 }));
    player.toggle();
    expect(player.playing()).toBe(true);
    player.toggle();
    expect(player.playing()).toBe(false);
  });

  it('plays and pauses from the button and the space key', async () => {
    await loadFilm(result({ frames: 300 }));
    one<HTMLButtonElement>('.pl-play').click();
    expect(player.playing()).toBe(true);
    const e = press(one('.pl'), { code: 'Space' });
    expect(e.defaultPrevented).toBe(true);
    expect(player.playing()).toBe(false);
  });

  it('restarts from the beginning when played at the end', async () => {
    await loadFilm(result({ frames: 60, fps: 30 }));
    player.seek(59);
    await settle();
    player.play();
    await vi.advanceTimersByTimeAsync(300);
    expect(player.playing()).toBe(true);
    expect(player.frame()).toBeLessThan(30);
  });

  it('loops back to the start instead of stopping when loop is on', async () => {
    await loadFilm(result({ frames: 31, fps: 30 }));
    player.setLoop(true);
    player.play();
    await vi.advanceTimersByTimeAsync(2500);
    expect(player.playing()).toBe(true);
    player.pause();
  });

  it('keeps playing after a reload when it was playing before', async () => {
    await loadFilm(result({ frames: 600, fps: 30 }));
    player.play();
    await vi.advanceTimersByTimeAsync(200);
    await loadFilm(result({ key: 'k2', base: '/c/', frames: 600, fps: 30 }));
    expect(player.playing()).toBe(true);
  });

  it('stops when cleared and goes back to empty', async () => {
    await loadFilm(result({ frames: 300 }));
    player.play();
    player.clear();
    expect(player.playing()).toBe(false);
    expect(player.result()).toBeNull();
    expect(player.total()).toBe(0);
    expect(one('.pl-time').textContent).toBe('00:00:00 / 00:00:00');
    expect(one('.pl-empty').hidden).toBe(false);
    expect(one<HTMLButtonElement>('.pl-play').disabled).toBe(true);
    expect(host.querySelectorAll('.pl-tick')).toHaveLength(0);
  });

  it('drops a load that finishes after the player was cleared', async () => {
    const res = result();
    films.set('/b/film.html', readyFilm());
    const p = player.load(res);
    player.clear();
    await vi.advanceTimersByTimeAsync(100);
    await p;
    expect(player.result()).toBeNull();
  });
});

describe('options', () => {
  it('toggles loop and reflects it on the button', async () => {
    await loadFilm();
    one<HTMLButtonElement>('.pl-loop').click();
    expect(one('.pl-loop').getAttribute('aria-pressed')).toBe('true');
    expect(one('.pl-loop').classList.contains('is-active')).toBe(true);
    one<HTMLButtonElement>('.pl-loop').click();
    expect(one('.pl-loop').getAttribute('aria-pressed')).toBe('false');
  });

  it('mutes and unmutes the sound bed', async () => {
    await loadFilm();
    const audio = one<HTMLAudioElement>('.pl-audio');
    player.setMuted(true);
    expect(audio.muted).toBe(true);
    expect(one('.pl-mute').getAttribute('aria-pressed')).toBe('true');
    one<HTMLButtonElement>('.pl-mute').click();
    expect(audio.muted).toBe(false);
    expect(one('.pl-mute').getAttribute('aria-pressed')).toBe('false');
  });

  it('points the audio at the bed and removes it when the next film has none', async () => {
    const audio = one<HTMLAudioElement>('.pl-audio');
    await loadFilm(result({ bed_url: '/bed.mp3' }));
    expect(audio.getAttribute('src')).toBe('/bed.mp3');
    await loadFilm(result({ key: 'k2', base: '/c/', bed_url: null }));
    expect(audio.hasAttribute('src')).toBe(false);
  });

  it('shows the error text and hides the empty note, then clears it', () => {
    player.setError('The kit has no shots');
    expect(one('.pl-error').hidden).toBe(false);
    expect(one('.pl-error').textContent).toBe('The kit has no shots');
    expect(one('.pl-empty').hidden).toBe(true);
    player.setError(null);
    expect(one('.pl-error').hidden).toBe(true);
    expect(one('.pl-empty').hidden).toBe(false);
  });

  it('shows the busy note only after the delay and keeps it a minimum time', async () => {
    const busy = one('.pl-busy');
    player.setBusy(true);
    await vi.advanceTimersByTimeAsync(299);
    expect(busy.classList.contains('is-shown')).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(busy.classList.contains('is-shown')).toBe(true);
    player.setBusy(false);
    await vi.advanceTimersByTimeAsync(100);
    expect(busy.classList.contains('is-shown')).toBe(true);
    await vi.advanceTimersByTimeAsync(200);
    expect(busy.classList.contains('is-shown')).toBe(false);
  });

  it('never shows the busy note when it is switched off within the delay', async () => {
    player.setBusy(true);
    await vi.advanceTimersByTimeAsync(100);
    player.setBusy(false);
    await vi.advanceTimersByTimeAsync(1000);
    expect(one('.pl-busy').classList.contains('is-shown')).toBe(false);
  });

  it('empties the host on dispose', () => {
    player.dispose();
    expect(host.childElementCount).toBe(0);
  });
});

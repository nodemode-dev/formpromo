export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export const framesToSeconds = (frames: number, fps: number): number => (fps > 0 ? frames / fps : 0);
export const secondsToFrames = (seconds: number, fps: number): number => Math.round(seconds * fps);

export function timecode(frames: number, fps: number): string {
  const f = Math.max(0, Math.round(frames));
  const rate = Math.max(1, Math.round(fps));
  const total = Math.floor(f / rate);
  const m = Math.floor(total / 60);
  const s = total % 60;
  const ff = f % rate;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}:${String(ff).padStart(2, '0')}`;
}

export function clock(seconds: number): string {
  const s = Math.round(Math.max(0, seconds) * 10) / 10;
  const m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(1).padStart(4, '0')}`;
}

export const barSeconds = (bpm: number, beatsPerBar = 4): number => (bpm > 0 ? (60 / bpm) * beatsPerBar : 0);
export const barsToFrames = (bars: number, bpm: number, fps: number, beatsPerBar = 4): number => Math.round(bars * barSeconds(bpm, beatsPerBar) * fps);
export const framesToBars = (frames: number, bpm: number, fps: number, beatsPerBar = 4): number => {
  const per = barSeconds(bpm, beatsPerBar) * fps;
  return per > 0 ? frames / per : 0;
};

export const frameToX = (frame: number, pxPerFrame: number, origin = 0): number => origin + frame * pxPerFrame;
export const xToFrame = (x: number, pxPerFrame: number, origin = 0): number => (pxPerFrame > 0 ? Math.round((x - origin) / pxPerFrame) : 0);

export interface Tick {
  frame: number;
  major: boolean;
  label: string;
}

export function rulerTicks(totalFrames: number, fps: number, pxPerSecond: number, minGapPx = 56): Tick[] {
  const steps = [0.5, 1, 2, 5, 10, 15, 30, 60, 120];
  const step = steps.find((s) => s * pxPerSecond >= minGapPx) ?? steps[steps.length - 1];
  const out: Tick[] = [];
  const total = totalFrames / fps;
  if (!(fps > 0) || !Number.isFinite(total)) return out;
  for (let t = 0; t <= total + 1e-6; t += step) {
    out.push({ frame: Math.round(t * fps), major: Number.isInteger(t) && t % (step * 2) === 0, label: clock(t) });
  }
  return out;
}

export function barTicks(totalFrames: number, bpm: number, fps: number): number[] {
  const per = barSeconds(bpm) * fps;
  if (per <= 0) return [];
  const out: number[] = [];
  for (let f = 0; f <= totalFrames; f += per) out.push(Math.round(f));
  return out;
}

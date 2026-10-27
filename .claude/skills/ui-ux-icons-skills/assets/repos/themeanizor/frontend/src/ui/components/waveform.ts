// Live, style-editable waveform for audio stage elements. Decodes real audio
// when a source is set (WebAudio); otherwise renders deterministic synthetic
// peaks so the waveform STYLE is designable before any file exists. Redraws
// on every engine change (cheap) so bar width/gap/rounding/color edits and
// accent swaps are instant.

import type { Engine } from "../../engine";
import type { StageElement } from "../../engine/spec";
import { synthPeaks } from "../../lib/wavepeaks";

const peakCache = new Map<string, number[]>();

async function decodePeaks(src: string, buckets = 220): Promise<number[]> {
  const res = await fetch(src);
  const buf = await res.arrayBuffer();
  const ac = new (window.AudioContext || (window as any).webkitAudioContext)();
  try {
    const audio = await ac.decodeAudioData(buf);
    const data = audio.getChannelData(0);
    const per = Math.floor(data.length / buckets);
    const peaks: number[] = [];
    for (let i = 0; i < buckets; i++) {
      let max = 0;
      const start = i * per;
      for (let j = 0; j < per; j += 16) {
        const v = Math.abs(data[start + j]);
        if (v > max) max = v;
      }
      peaks.push(Math.max(0.04, Math.min(1, max * 1.3)));
    }
    return peaks;
  } finally {
    void ac.close();
  }
}

export function mountWaveform(canvas: HTMLCanvasElement, elId: string, engine: Engine): () => void {
  const ctx = canvas.getContext("2d")!;
  let peaks = synthPeaks(220);
  let loadedSrc = "";

  function el(): StageElement | undefined {
    return engine.element(elId);
  }

  function maybeLoad(): void {
    const e = el();
    if (!e || !e.src || e.src === loadedSrc) return;
    loadedSrc = e.src;
    const cached = peakCache.get(e.src);
    if (cached) {
      peaks = cached;
      draw();
      return;
    }
    decodePeaks(e.src)
      .then((p) => {
        peakCache.set(e.src, p);
        if (el()?.src === e.src) {
          peaks = p;
          draw();
        }
      })
      .catch(() => {
        /* cross-origin or non-audio: keep synthetic peaks */
      });
  }

  function draw(): void {
    const e = el();
    if (!e || !e.wave) return;
    const wave = e.wave;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w === 0 || h === 0) return;
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const color =
      wave.colorMode === "accent"
        ? getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#4f8cff"
        : wave.custom;
    ctx.fillStyle = color;
    ctx.strokeStyle = color;

    const step = wave.barW + wave.gap;
    const count = Math.max(4, Math.floor(w / step));
    const pick = (i: number) => peaks[Math.floor((i / count) * peaks.length)] ?? 0.3;

    if (wave.style === "line") {
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (let i = 0; i <= count; i++) {
        const x = i * step;
        const y = h / 2 + (pick(i) - 0.5) * h * 0.9 * (i % 2 === 0 ? 1 : -1);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      return;
    }

    for (let i = 0; i < count; i++) {
      const p = pick(i);
      const x = i * step;
      const bh = Math.max(2, p * h * (wave.style === "mirror" ? 0.92 : 0.95));
      const y = wave.style === "mirror" ? (h - bh) / 2 : h - bh;
      const r = Math.min(wave.round, wave.barW / 2, bh / 2);
      ctx.beginPath();
      if (typeof (ctx as any).roundRect === "function") {
        (ctx as any).roundRect(x, y, wave.barW, bh, r);
      } else {
        ctx.rect(x, y, wave.barW, bh);
      }
      ctx.fill();
    }
  }

  const redraw = (): void => {
    maybeLoad();
    draw();
  };
  const offChange = engine.events.on("change", redraw);
  const offReplace = engine.events.on("replace", redraw);
  const ro = new ResizeObserver(draw);
  ro.observe(canvas);
  redraw();

  return () => {
    offChange();
    offReplace();
    ro.disconnect();
  };
}

import { el, escapeHtml, q, setChecked, setClass, setStyleVar, setText, setValue } from './dom';

export interface Segmented<T extends string> {
  el: HTMLElement;
  set(value: T | null): void;
  enable(allowed: T[] | null): void;
}

export function segmented<T extends string>(items: Array<{ value: T; label: string; title?: string }>, onChange: (v: T) => void, label = ''): Segmented<T> {
  const root = el(`<div class="seg" role="group" aria-label="${escapeHtml(label)}">${items.map((i) => `<button type="button" data-v="${escapeHtml(i.value)}" title="${escapeHtml(i.title ?? i.label)}">${escapeHtml(i.label)}</button>`).join('')}</div>`);
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('button'));
  buttons.forEach((b) => b.addEventListener('click', () => onChange(b.dataset.v as T)));
  return {
    el: root,
    set: (value) => buttons.forEach((b) => setClass(b, 'is-active', b.dataset.v === value)),
    enable: (allowed) => buttons.forEach((b) => {
      const off = allowed !== null && !allowed.includes(b.dataset.v as T);
      if (b.disabled !== off) b.disabled = off;
    }),
  };
}

export interface Switch {
  el: HTMLElement;
  set(on: boolean): void;
}

export function switchControl(onChange: (on: boolean) => void, label = ''): Switch {
  const root = el(`<label class="switch"><input type="checkbox" aria-label="${escapeHtml(label)}"><span></span></label>`);
  const input = q<HTMLInputElement>(root, 'input');
  input.addEventListener('change', () => onChange(input.checked));
  return { el: root, set: (on) => setChecked(input, on) };
}

export interface Slider {
  el: HTMLElement;
  set(value: number): void;
}

export function slider(opts: { min: number; max: number; step: number; decimals?: number }, onChange: (v: number) => void): Slider {
  const root = el(`<div class="slider"><input class="range" type="range" min="${opts.min}" max="${opts.max}" step="${opts.step}"><input class="input tabular" type="text" inputmode="decimal"></div>`);
  const range = q<HTMLInputElement>(root, '.range');
  const num = q<HTMLInputElement>(root, '.input');
  const d = opts.decimals ?? 1;
  const fmt = (v: number): string => v.toFixed(d);
  range.addEventListener('input', () => {
    num.value = fmt(Number(range.value));
    onChange(Number(range.value));
  });
  num.addEventListener('change', () => {
    const v = Math.min(opts.max, Math.max(opts.min, num.value.trim() ? Number(num.value) : NaN));
    if (!Number.isFinite(v)) {
      num.value = fmt(Number(range.value));
      return;
    }
    range.value = String(v);
    num.value = fmt(v);
    onChange(v);
  });
  return {
    el: root,
    set: (v) => {
      setValue(range, String(v));
      setValue(num, fmt(v));
    },
  };
}

export const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export interface ColorField {
  el: HTMLElement;
  set(hex: string): void;
}

export function colorField(onChange: (hex: string) => void): ColorField {
  const root = el('<div class="colour"><label class="colour-swatch"><input type="color"></label><input class="input mono" type="text" spellcheck="false" maxlength="7"></div>');
  const swatch = q<HTMLElement>(root, '.colour-swatch');
  const picker = q<HTMLInputElement>(root, 'input[type=color]');
  const text = q<HTMLInputElement>(root, 'input.input');
  const paint = (hex: string): void => setStyleVar(swatch, '--swatch', hex);
  picker.addEventListener('input', () => {
    text.value = picker.value;
    text.classList.remove('is-invalid');
    paint(picker.value);
    onChange(picker.value);
  });
  text.addEventListener('input', () => {
    const ok = HEX.test(text.value);
    text.classList.toggle('is-invalid', !ok);
    if (ok) {
      paint(text.value);
      onChange(text.value);
    }
  });
  return {
    el: root,
    set: (hex) => {
      setValue(text, hex);
      if (HEX.test(hex)) {
        paint(hex);
        if (picker.value !== hex && hex.length === 7) picker.value = hex;
      }
    },
  };
}

export interface Meter {
  el: HTMLElement;
  set(fraction: number | null): void;
}

export function meter(): Meter {
  const root = el('<div class="meter" role="progressbar"><i></i></div>');
  return { el: root, set: (f) => setStyleVar(root, '--v', String(f === null ? 0 : Math.min(1, Math.max(0, f)))) };
}

export function badge(text: string, tone?: 'ok' | 'warn' | 'error' | 'info'): HTMLElement {
  const b = el(`<span class="badge"${tone ? ` data-tone="${tone}"` : ''}></span>`);
  setText(b, text);
  return b;
}

export function chip(text: string, tone?: 'ok' | 'warn' | 'error' | 'info'): HTMLElement {
  const c = el(`<span class="chip"${tone ? ` data-tone="${tone}"` : ''}></span>`);
  setText(c, text);
  return c;
}

export function kbd(text: string): HTMLElement {
  const k = el('<kbd class="kbd"></kbd>');
  setText(k, text);
  return k;
}

export function emptyState(opts: { icon: string; title: string; text: string; actions?: HTMLElement[] }): HTMLElement {
  const root = el(`<div class="empty-state"><div class="es-icon">${opts.icon}</div><div class="es-title"></div><div class="es-text"></div><div class="es-actions"></div></div>`);
  setText(q(root, '.es-title'), opts.title);
  setText(q(root, '.es-text'), opts.text);
  const actions = q(root, '.es-actions');
  for (const a of opts.actions ?? []) actions.appendChild(a);
  return root;
}

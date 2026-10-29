import { el, escapeHtml, q, qa, setText } from './dom';
import { icon } from './icons';

export interface DialogButton {
  label: string;
  value: string;
  kind?: 'primary' | 'danger' | 'default';
  validate?: boolean;
}

export interface DialogSpec {
  title: string;
  width?: number;
  body: HTMLElement | string;
  buttons: DialogButton[];
  focus?: string;
  validate?: () => boolean;
}

export interface DialogOptions {
  dismissable?: boolean;
  role?: 'dialog' | 'alertdialog';
}

export interface OverlayLayer {
  release(): void;
  isTop(): boolean;
}

export interface FormField {
  name: string;
  label: string;
  type?: 'text' | 'textarea' | 'select' | 'switch';
  value?: string | boolean;
  placeholder?: string;
  hint?: string;
  options?: Array<{ value: string; label: string }>;
  pattern?: RegExp;
  required?: boolean;
  error?: string;
}

export type FormResult = Record<string, string | boolean>;

const layers: object[] = [];
export const anyDialogOpen = (): boolean => layers.length > 0;

export function overlayLayer(): OverlayLayer {
  const token = {};
  layers.push(token);
  return {
    release: () => {
      const i = layers.indexOf(token);
      if (i >= 0) layers.splice(i, 1);
    },
    isTop: () => layers[layers.length - 1] === token,
  };
}

export function holdOverlay(): () => void {
  return overlayLayer().release;
}

function raise(scrim: HTMLElement): void {
  document.dispatchEvent(new CustomEvent('formpromo:dialog-open'));
  const root = scrim.parentElement;
  if (!root) return;
  for (let n = scrim.nextElementSibling; n; n = n.nextElementSibling) {
    if (n.classList.contains('scrim') && !(n as HTMLElement).hidden) {
      root.appendChild(scrim);
      return;
    }
  }
}

export function trapTab(box: HTMLElement, e: KeyboardEvent): void {
  const list = qa<HTMLElement>(box, 'button:not(:disabled), [tabindex="0"], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href]').filter((n) => n.offsetParent !== null);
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

export class Dialog {
  readonly scrim: HTMLElement;
  readonly box: HTMLElement;
  readonly head: HTMLElement;
  readonly body: HTMLElement;
  readonly foot: HTMLElement;
  readonly title: HTMLElement;
  private lastFocus: HTMLElement | null = null;
  private layer: OverlayLayer | null = null;
  onClose: (() => void) | null = null;

  constructor(title: string, width = 440, opts: DialogOptions = {}) {
    const dismissable = opts.dismissable !== false;
    const close = dismissable ? `<button class="icon-btn" type="button" data-close aria-label="Close" title="Close">${icon('close', 16)}</button>` : '';
    this.scrim = el(`<div class="scrim" hidden><div class="dialog" role="${opts.role ?? 'dialog'}" aria-modal="true" tabindex="-1"><div class="dialog-head"><span class="dialog-title"></span>${close}</div><div class="dialog-body"></div><div class="dialog-foot"></div></div></div>`);
    this.box = q(this.scrim, '.dialog');
    this.head = q(this.scrim, '.dialog-head');
    this.title = q(this.scrim, '.dialog-title');
    this.body = q(this.scrim, '.dialog-body');
    this.foot = q(this.scrim, '.dialog-foot');
    this.box.style.setProperty('--dialog-w', `${width}px`);
    setText(this.title, title);
    if (dismissable) {
      q(this.scrim, '[data-close]').addEventListener('click', () => this.close());
      this.scrim.addEventListener('pointerdown', (e) => {
        if (e.target === this.scrim) this.close();
      });
    }
    this.scrim.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') {
        e.preventDefault();
        if (dismissable) this.close();
      } else if (e.key === 'Tab') trapTab(this.box, e);
    });
    document.getElementById('overlay-root')?.appendChild(this.scrim);
  }

  get isOpen(): boolean {
    return !this.scrim.hidden;
  }

  get isTop(): boolean {
    return !!this.layer?.isTop();
  }

  open(focus?: HTMLElement | null): void {
    if (this.isOpen) return;
    this.lastFocus = document.activeElement as HTMLElement | null;
    raise(this.scrim);
    this.scrim.hidden = false;
    this.layer = overlayLayer();
    (focus ?? this.box).focus({ preventScroll: true });
  }

  close(): void {
    if (!this.isOpen) return;
    this.scrim.hidden = true;
    this.layer?.release();
    this.layer = null;
    this.onClose?.();
    if (this.scrim.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    this.lastFocus?.focus?.({ preventScroll: true });
  }

  button(label: string, kind: '' | 'primary' | 'danger', run: () => void): HTMLButtonElement {
    const b = el<HTMLButtonElement>(`<button type="button" class="btn${kind ? ` btn-${kind}` : ''}"></button>`);
    b.textContent = label;
    b.addEventListener('click', run);
    this.foot.appendChild(b);
    return b;
  }
}

export class Dialogs {
  private readonly scrim: HTMLElement;
  private readonly box: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly body: HTMLElement;
  private readonly foot: HTMLElement;
  private lastFocus: HTMLElement | null = null;
  private layer: OverlayLayer | null = null;
  private settle: ((v: string | null) => void) | null = null;

  constructor() {
    this.scrim = el(`<div class="scrim" hidden><div class="dialog" role="dialog" aria-modal="true" tabindex="-1"><div class="dialog-head"><span class="dialog-title"></span><button class="icon-btn" type="button" data-close aria-label="Close">${icon('close', 16)}</button></div><div class="dialog-body"></div><div class="dialog-foot"></div></div></div>`);
    this.box = q(this.scrim, '.dialog');
    this.titleEl = q(this.scrim, '.dialog-title');
    this.body = q(this.scrim, '.dialog-body');
    this.foot = q(this.scrim, '.dialog-foot');
    q(this.scrim, '[data-close]').addEventListener('click', () => this.finish(null));
    this.scrim.addEventListener('pointerdown', (e) => {
      if (e.target === this.scrim) this.finish(null);
    });
    this.scrim.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') {
        e.preventDefault();
        this.finish(null);
      } else if (e.key === 'Enter' && !(e.target instanceof HTMLTextAreaElement) && !(e.target instanceof HTMLButtonElement)) {
        const primary = this.foot.querySelector<HTMLButtonElement>('.btn-primary:not(:disabled)');
        if (primary) {
          e.preventDefault();
          primary.click();
        }
      } else if (e.key === 'Tab') {
        trapTab(this.box, e);
      }
    });
    document.getElementById('overlay-root')?.appendChild(this.scrim);
  }

  get isOpen(): boolean {
    return !this.scrim.hidden;
  }

  show(spec: DialogSpec): Promise<string | null> {
    if (this.settle) this.finish(null);
    this.lastFocus = document.activeElement as HTMLElement | null;
    this.box.style.setProperty('--dialog-w', `${spec.width ?? 440}px`);
    setText(this.titleEl, spec.title);
    if (typeof spec.body === 'string') {
      this.body.replaceChildren(el(`<p>${escapeHtml(spec.body)}</p>`));
    } else this.body.replaceChildren(spec.body);
    this.foot.replaceChildren(
      ...spec.buttons.map((b) => {
        const btn = el<HTMLButtonElement>(`<button type="button" class="btn${b.kind === 'primary' ? ' btn-primary' : b.kind === 'danger' ? ' btn-danger' : ''}"></button>`);
        btn.textContent = b.label;
        btn.dataset.value = b.value;
        btn.addEventListener('click', () => {
          if (b.validate && spec.validate && !spec.validate()) return;
          this.finish(b.value);
        });
        return btn;
      }),
    );
    raise(this.scrim);
    this.scrim.hidden = false;
    this.layer = overlayLayer();
    const preferred = spec.focus ? this.body.querySelector<HTMLElement>(spec.focus) : this.body.querySelector<HTMLElement>('input, select, textarea');
    (preferred ?? this.foot.querySelector<HTMLElement>('.btn-primary') ?? this.box).focus({ preventScroll: true });
    return new Promise((resolve) => {
      this.settle = resolve;
    });
  }

  private finish(value: string | null): void {
    const settle = this.settle;
    if (!settle) return;
    this.settle = null;
    this.scrim.hidden = true;
    this.layer?.release();
    this.layer = null;
    this.lastFocus?.focus?.({ preventScroll: true });
    settle(value);
  }

  close(): void {
    this.finish(null);
  }

  async confirm(opts: { title: string; text: string; ok?: string; cancel?: string; danger?: boolean }): Promise<boolean> {
    const v = await this.show({
      title: opts.title,
      body: opts.text,
      buttons: [
        { label: opts.cancel ?? 'Cancel', value: 'cancel' },
        { label: opts.ok ?? 'OK', value: 'ok', kind: opts.danger ? 'danger' : 'primary' },
      ],
    });
    return v === 'ok';
  }

  async notice(title: string, text: string): Promise<void> {
    await this.show({ title, body: text, buttons: [{ label: 'Close', value: 'ok', kind: 'primary' }] });
  }

  async form(opts: { title: string; fields: FormField[]; ok?: string; width?: number; intro?: string }): Promise<FormResult | null> {
    const wrap = el('<div class="dialog-form"></div>');
    if (opts.intro) wrap.appendChild(el(`<p>${escapeHtml(opts.intro)}</p>`));
    const inputs = new Map<string, HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>();
    const errors = new Map<string, HTMLElement>();
    for (const f of opts.fields) {
      const row = el(`<div class="field"><label></label><div class="control"></div><div class="field-error"></div></div>`);
      setText(q(row, 'label'), f.label);
      const type = f.type ?? 'text';
      let input: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
      if (type === 'textarea') {
        input = el<HTMLTextAreaElement>('<textarea class="textarea" rows="3" spellcheck="false"></textarea>');
        input.value = String(f.value ?? '');
      } else if (type === 'select') {
        input = el<HTMLSelectElement>('<select class="select"></select>');
        for (const o of f.options ?? []) {
          const opt = document.createElement('option');
          opt.value = o.value;
          opt.textContent = o.label;
          input.appendChild(opt);
        }
        input.value = String(f.value ?? '');
      } else if (type === 'switch') {
        const sw = el('<label class="switch"><input type="checkbox"><span></span></label>');
        input = q<HTMLInputElement>(sw, 'input');
        input.checked = !!f.value;
        q(row, '.control').appendChild(sw);
      } else {
        input = el<HTMLInputElement>('<input class="input" type="text" spellcheck="false" autocomplete="off">');
        input.value = String(f.value ?? '');
      }
      if (type !== 'switch') q(row, '.control').appendChild(input);
      if ('placeholder' in input && f.placeholder) input.placeholder = f.placeholder;
      setText(q(row, '.field-error'), f.hint ?? '');
      q(row, '.field-error').classList.add('is-hint');
      inputs.set(f.name, input);
      errors.set(f.name, q(row, '.field-error'));
      wrap.appendChild(row);
    }
    const read = (): FormResult => {
      const out: FormResult = {};
      for (const f of opts.fields) {
        const i = inputs.get(f.name);
        out[f.name] = i instanceof HTMLInputElement && i.type === 'checkbox' ? i.checked : (i?.value ?? '').trim();
      }
      return out;
    };
    const check = (): boolean => {
      const result = read();
      let bad = false;
      for (const f of opts.fields) {
        const val = result[f.name];
        const slot = errors.get(f.name);
        const i = inputs.get(f.name);
        let msg = f.hint ?? '';
        let invalid = false;
        if (f.required && (val === '' || val === undefined)) {
          msg = f.error || `${f.label} is needed`;
          invalid = true;
        } else if (f.pattern && typeof val === 'string' && val !== '' && !f.pattern.test(val)) {
          msg = f.error || `${f.label} is not valid`;
          invalid = true;
        }
        if (slot) {
          setText(slot, msg);
          slot.classList.toggle('is-hint', !invalid);
        }
        i?.classList.toggle('is-invalid', invalid);
        if (invalid) bad = true;
      }
      if (bad) wrap.querySelector<HTMLElement>('.is-invalid')?.focus({ preventScroll: true });
      return !bad;
    };
    const v = await this.show({ title: opts.title, width: opts.width, body: wrap, validate: check, buttons: [{ label: 'Cancel', value: 'cancel' }, { label: opts.ok ?? 'OK', value: 'ok', kind: 'primary', validate: true }] });
    return v === 'ok' ? read() : null;
  }

  async prompt(opts: { title: string; label: string; value?: string; placeholder?: string; ok?: string; pattern?: RegExp; error?: string }): Promise<string | null> {
    const r = await this.form({ title: opts.title, ok: opts.ok, fields: [{ name: 'v', label: opts.label, value: opts.value, placeholder: opts.placeholder, required: true, pattern: opts.pattern, error: opts.error }] });
    return r ? String(r.v) : null;
  }
}

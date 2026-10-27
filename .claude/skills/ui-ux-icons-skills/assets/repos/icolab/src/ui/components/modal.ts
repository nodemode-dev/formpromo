// Lightweight modal helper. Returns promises so callers can await the result.
import { el } from '../../lib/dom.ts';

let scrim: HTMLElement | null = null;

function ensure(): HTMLElement {
  if (!scrim) {
    scrim = el('div', { class: 'modal-scrim' });
    document.body.append(scrim);
    scrim.addEventListener('mousedown', (e) => {
      if (e.target === scrim) close();
    });
  }
  return scrim;
}

function close(): void {
  if (scrim) {
    scrim.classList.remove('open');
    scrim.replaceChildren();
  }
}

interface PromptOpts {
  title: string;
  message?: string;
  value?: string;
  placeholder?: string;
  confirmLabel?: string;
}

export function promptText(opts: PromptOpts): Promise<string | null> {
  return new Promise((resolve) => {
    const s = ensure();
    const input = el('input', { type: 'text', value: opts.value ?? '', placeholder: opts.placeholder ?? '' });
    const finish = (val: string | null) => { close(); resolve(val); };
    const modal = el('div', { class: 'modal' }, [
      el('h3', {}, [opts.title]),
      ...(opts.message ? [el('p', {}, [opts.message])] : []),
      input,
      el('div', { class: 'modal-actions' }, [
        el('button', { class: 'btn', onclick: () => finish(null) }, ['Cancel']),
        el('button', { class: 'btn primary', onclick: () => finish(input.value) }, [opts.confirmLabel ?? 'Save']),
      ]),
    ]);
    s.replaceChildren(modal);
    s.classList.add('open');
    input.focus();
    input.select();
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') finish(input.value);
      if (e.key === 'Escape') finish(null);
    });
  });
}

interface ConfirmOpts {
  title: string;
  message?: string;
  confirmLabel?: string;
  danger?: boolean;
}

export function confirmDialog(opts: ConfirmOpts): Promise<boolean> {
  return new Promise((resolve) => {
    const s = ensure();
    const finish = (val: boolean) => { close(); resolve(val); };
    const modal = el('div', { class: 'modal' }, [
      el('h3', {}, [opts.title]),
      ...(opts.message ? [el('p', {}, [opts.message])] : []),
      el('div', { class: 'modal-actions' }, [
        el('button', { class: 'btn', onclick: () => finish(false) }, ['Cancel']),
        el('button', { class: `btn ${opts.danger ? 'danger' : 'primary'}`, onclick: () => finish(true) }, [opts.confirmLabel ?? 'Confirm']),
      ]),
    ]);
    s.replaceChildren(modal);
    s.classList.add('open');
  });
}

interface TextareaOpts {
  title: string;
  message?: string;
  value?: string;
  confirmLabel?: string;
  readOnly?: boolean;
}

export function textareaDialog(opts: TextareaOpts): Promise<string | null> {
  return new Promise((resolve) => {
    const s = ensure();
    const ta = el('textarea', { value: opts.value ?? '', readOnly: !!opts.readOnly });
    const finish = (val: string | null) => { close(); resolve(val); };
    const actions = opts.readOnly
      ? [el('button', { class: 'btn primary', onclick: () => finish(null) }, ['Close'])]
      : [
          el('button', { class: 'btn', onclick: () => finish(null) }, ['Cancel']),
          el('button', { class: 'btn primary', onclick: () => finish(ta.value) }, [opts.confirmLabel ?? 'Import']),
        ];
    const modal = el('div', { class: 'modal' }, [
      el('h3', {}, [opts.title]),
      ...(opts.message ? [el('p', {}, [opts.message])] : []),
      ta,
      el('div', { class: 'modal-actions' }, actions),
    ]);
    s.replaceChildren(modal);
    s.classList.add('open');
    ta.focus();
  });
}

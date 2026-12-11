import { el } from './dom';

const timers = new WeakMap<Element, number>();
const SLOTS = 4;

export type ToastKind = 'info' | 'error' | 'ok';

export interface ToastAction { label: string; run: () => void }

export function toast(text: string, kind: ToastKind = 'info', action?: ToastAction): void {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const ms = action ? 12000 : kind === 'error' ? 6000 : 3600;
  const cls = `toast${kind === 'error' ? ' is-error' : kind === 'ok' ? ' is-ok' : ''}${action ? ' has-action' : ''}`;
  const same = Array.from(root.children).find((n) => (n.firstElementChild?.textContent ?? n.textContent) === text && n.className === cls);
  if (same) {
    window.clearTimeout(timers.get(same));
    timers.set(same, window.setTimeout(() => same.remove(), ms));
    return;
  }
  const node = el(`<div class="${cls}" role="status"></div>`);
  if (action) {
    const words = el('<span class="toast-text"></span>');
    words.textContent = text;
    const go = el<HTMLButtonElement>('<button class="btn btn-sm toast-act" type="button"></button>');
    go.textContent = action.label;
    go.addEventListener('click', () => {
      window.clearTimeout(timers.get(node));
      node.remove();
      action.run();
    });
    node.append(words, go);
  } else node.textContent = text;
  root.appendChild(node);
  while (root.children.length > SLOTS) root.firstElementChild?.remove();
  timers.set(node, window.setTimeout(() => node.remove(), ms));
}

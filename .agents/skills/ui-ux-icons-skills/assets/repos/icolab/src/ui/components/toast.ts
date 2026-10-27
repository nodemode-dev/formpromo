// Single toast instance. Non-blocking, auto-dismiss, no layout shift.
import { el } from '../../lib/dom.ts';

let node: HTMLElement | null = null;
let timer: number | undefined;

function ensure(): HTMLElement {
  if (!node) {
    node = el('div', { class: 'toast', role: 'status' });
    document.body.append(node);
  }
  return node;
}

export function toast(message: string, ms = 1300): void {
  const n = ensure();
  n.textContent = message;
  // force reflow so re-triggering restarts the transition cleanly
  void n.offsetWidth;
  n.classList.add('show');
  if (timer !== undefined) clearTimeout(timer);
  timer = window.setTimeout(() => n.classList.remove('show'), ms);
}

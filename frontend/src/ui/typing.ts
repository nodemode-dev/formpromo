import { onAndroid } from './android';

const FIELD = 'input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"], [type="color"], [type="file"]), textarea, select, [contenteditable="true"]';

export function typingIn(within: Node): HTMLElement | null {
  const at = document.activeElement;
  return at instanceof HTMLElement && at.matches(FIELD) && within.contains(at) ? at : null;
}

export function keepFieldInView(): void {
  if (!onAndroid()) return;
  let frame = 0;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => typingIn(document.body)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
  });
}

export function onResize(close: () => void, place: () => void): void {
  let wide = window.innerWidth;
  window.addEventListener('resize', () => {
    const same = window.innerWidth === wide;
    wide = window.innerWidth;
    if (same && onAndroid()) place();
    else close();
  });
}

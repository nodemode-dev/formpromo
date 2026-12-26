const REACH = 22;
const STILL = 4;
const LANE = '.ed-lane-handle';
const GRIPS = `${LANE}, .ed-split, .cv-home-resizer, .ft-dock-grip`;
const CONTROL = 'button, input, select, textarea, a[href], label, [role="tab"], [contenteditable="true"]';

interface Held { id: number; x: number; y: number; grip: HTMLElement; rest: Element; moved: boolean }

function nearest(x: number, y: number): HTMLElement | null {
  let best: HTMLElement | null = null;
  let at = REACH;
  for (const grip of document.querySelectorAll<HTMLElement>(GRIPS)) {
    const r = grip.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const px = Math.max(r.left + 1, Math.min(x, r.right - 1));
    const py = Math.max(r.top + 1, Math.min(y, r.bottom - 1));
    const far = Math.hypot(x - px, y - py);
    if (far > at || (far > 0 && grip.closest('.ed-lane.is-fixed'))) continue;
    if (document.elementFromPoint(px, py) !== grip) continue;
    best = grip;
    at = far;
  }
  return best;
}

function send(to: Element, type: string, e: PointerEvent): void {
  to.dispatchEvent(new PointerEvent(type, {
    bubbles: true, cancelable: true, composed: true, view: window, pointerId: e.pointerId, pointerType: e.pointerType, isPrimary: e.isPrimary,
    button: 0, buttons: e.buttons, clientX: e.clientX, clientY: e.clientY, screenX: e.screenX, screenY: e.screenY, pressure: e.pressure,
  }));
}

export function fingerReach(): void {
  let held: Held | null = null;
  document.addEventListener('pointerdown', (e) => {
    if (!e.isTrusted || e.pointerType !== 'touch' || !e.isPrimary || !(e.target instanceof Element)) return;
    held = null;
    const control = e.target.closest(CONTROL);
    if (control && !control.matches(GRIPS)) return;
    const grip = nearest(e.clientX, e.clientY);
    if (!grip) return;
    e.stopPropagation();
    held = { id: e.pointerId, x: e.clientX, y: e.clientY, grip, rest: grip.contains(e.target) ? grip.parentElement ?? grip : e.target, moved: false };
    send(grip, 'pointerdown', e);
  }, true);
  document.addEventListener('pointermove', (e) => {
    if (!held || e.pointerId !== held.id || !e.isTrusted || held.moved) return;
    held.moved = Math.hypot(e.clientX - held.x, e.clientY - held.y) > STILL;
    if (!held.moved) e.stopPropagation();
  }, true);
  document.addEventListener('pointerup', (e) => {
    if (!held || e.pointerId !== held.id || !e.isTrusted) return;
    const { grip, rest, moved } = held;
    held = null;
    if (moved) return;
    e.stopPropagation();
    send(grip, 'pointercancel', e);
    if (rest.isConnected) send(rest, 'pointerdown', e);
  }, true);
  document.addEventListener('pointercancel', (e) => {
    if (e.isTrusted && e.pointerId === held?.id) held = null;
  }, true);
  document.addEventListener('touchmove', (e) => {
    if (held && !held.grip.matches(LANE) && e.cancelable) e.preventDefault();
  }, { capture: true, passive: false });
}

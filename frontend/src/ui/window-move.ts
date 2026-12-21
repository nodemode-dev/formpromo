export interface Mover { place(): void }

export function movable(frame: HTMLElement, head: HTMLElement, key: string): Mover {
  let offset = { x: 0, y: 0 };
  const moveTo = (x: number, y: number): void => {
    const was = offset;
    const r = frame.getBoundingClientRect();
    if (!r.width) return;
    const left = r.left - was.x;
    const top = r.top - was.y;
    const nx = Math.min(Math.max(x, 48 - r.width - left), window.innerWidth - 48 - left);
    const ny = Math.min(Math.max(y, -top), window.innerHeight - 44 - top);
    offset = { x: nx, y: ny };
    frame.style.translate = nx || ny ? `${nx}px ${ny}px` : '';
  };
  const kept = (): { x: number; y: number } => {
    try {
      const v = JSON.parse(localStorage.getItem(key) ?? '{}') as { x?: unknown; y?: unknown };
      return typeof v.x === 'number' && typeof v.y === 'number' ? { x: v.x, y: v.y } : { x: 0, y: 0 };
    } catch {
      return { x: 0, y: 0 };
    }
  };
  head.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || (e.target as Element).closest('button, input, label')) return;
    const at = { ...offset };
    const sx = e.clientX;
    const sy = e.clientY;
    head.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent): void => moveTo(at.x + ev.clientX - sx, at.y + ev.clientY - sy);
    const up = (): void => {
      head.removeEventListener('pointermove', move);
      head.removeEventListener('pointerup', up);
      head.removeEventListener('pointercancel', up);
      try {
        localStorage.setItem(key, JSON.stringify(offset));
      } catch {
        return;
      }
    };
    head.addEventListener('pointermove', move);
    head.addEventListener('pointerup', up);
    head.addEventListener('pointercancel', up);
  });
  return {
    place: () => {
      offset = { x: 0, y: 0 };
      frame.style.translate = '';
      const spot = kept();
      moveTo(spot.x, spot.y);
    },
  };
}

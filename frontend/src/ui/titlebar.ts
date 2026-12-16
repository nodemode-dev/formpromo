import { t } from './i18n';

export type TitlebarMode = 'own' | 'desktop' | 'mac' | 'none';
export interface TitlebarState { mode: TitlebarMode; desktop: boolean; setting: boolean }

const EDGES = ['North', 'South', 'East', 'West', 'NorthEast', 'NorthWest', 'SouthEast', 'SouthWest'] as const;

const inDesktop = (): boolean => '__TAURI_INTERNALS__' in window;

export function titlebarMode(): TitlebarMode {
  const root = document.documentElement.classList;
  return root.contains('tb-own') ? 'own' : root.contains('tb-desktop') ? 'desktop' : root.contains('tb-mac') ? 'mac' : 'none';
}

export const ownsWindow = (): boolean => inDesktop() && titlebarMode() !== 'mac';

async function current(): Promise<import('@tauri-apps/api/window').Window> {
  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  return getCurrentWindow();
}

export function windowAction(act: 'min' | 'max' | 'close'): void {
  if (!inDesktop()) return;
  void current().then((win) => (act === 'min' ? win.minimize() : act === 'max' ? win.toggleMaximize() : win.close())).catch(() => undefined);
}

let bound = false;

export function bindTitlebar(): void {
  const ctl = document.querySelector<HTMLElement>('.cv-titlebar .cv-win-ctl');
  if (bound || titlebarMode() !== 'own' || !inDesktop() || !ctl) return;
  bound = true;
  const max = ctl.querySelector<HTMLElement>('[data-win="max"]');
  if (!max) return;
  for (const b of Array.from(ctl.querySelectorAll<HTMLElement>('[data-win]'))) {
    const label = t(b.title);
    if (b.title !== label) {
      b.title = label;
      b.setAttribute('aria-label', label);
    }
  }
  void current().then((win) => {
    const paint = async (): Promise<void> => {
      const on = await win.isMaximized().catch(() => false);
      max.classList.toggle('is-max', on);
      const label = on ? t('Restore') : t('Maximise');
      if (max.title !== label) {
        max.title = label;
        max.setAttribute('aria-label', label);
      }
    };
    ctl.addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).closest<HTMLElement>('[data-win]')?.dataset.win;
      if (act === 'min') void win.minimize();
      if (act === 'max') void win.toggleMaximize().then(paint);
      if (act === 'close') void win.close();
    });
    void win.onResized(() => void paint());
    void paint();
    const edges = document.createElement('div');
    edges.className = 'cv-win-edges';
    for (const edge of EDGES) {
      const grip = document.createElement('div');
      grip.className = `cv-win-edge is-${edge.toLowerCase()}`;
      grip.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        void win.startResizeDragging(edge);
      });
      edges.appendChild(grip);
    }
    document.body.appendChild(edges);
  }).catch(() => undefined);
}

export async function titlebarState(): Promise<TitlebarState | null> {
  if (!inDesktop()) return null;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    return await invoke<TitlebarState>('titlebar_get');
  } catch {
    return null;
  }
}

export async function useDesktopTitlebar(desktop: boolean): Promise<TitlebarState | null> {
  if (!inDesktop()) return null;
  const { invoke } = await import('@tauri-apps/api/core');
  const state = await invoke<TitlebarState>('titlebar_set', { desktop });
  const root = document.documentElement.classList;
  root.toggle('tb-own', state.mode === 'own');
  root.toggle('tb-desktop', state.mode === 'desktop');
  bindTitlebar();
  return state;
}

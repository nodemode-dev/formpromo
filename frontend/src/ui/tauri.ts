import type { TauriBridge } from './panel';
import { toast } from './toast';

export const inTauri = (): boolean => '__TAURI_INTERNALS__' in window;

export function copyPath(path: string): void {
  void navigator.clipboard?.writeText(path).then(() => toast('Path copied'), () => undefined);
}

export function tauriBridge(): TauriBridge | null {
  if (!inTauri()) return null;
  return {
    reveal(path: string) {
      void import('@tauri-apps/api/core')
        .then(({ invoke }) => invoke('reveal_path', { path }))
        .catch(() => copyPath(path));
    },
  };
}

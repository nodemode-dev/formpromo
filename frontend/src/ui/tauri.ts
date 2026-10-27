import type { TauriBridge } from './panel';
import { toast } from './toast';

export const inTauri = (): boolean => '__TAURI_INTERNALS__' in window;

export function tauriBridge(): TauriBridge | null {
  if (!inTauri()) return null;
  return {
    async pick() {
      const dialog = await import('@tauri-apps/plugin-dialog');
      const r = await dialog.open({ multiple: true, directory: false });
      if (!r) return null;
      return Array.isArray(r) ? r : [r];
    },
    reveal(path: string) {
      void navigator.clipboard?.writeText(path).then(() => toast('Path copied'), () => undefined);
    },
  };
}

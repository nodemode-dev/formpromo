import type { Plugin } from 'vite';
import { icon } from '../src/ui/icons.ts';
import pkg from '../package.json' with { type: 'json' };

export function staticShell(): Plugin {
  return {
    name: 'formpromo-static-shell',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html
          .replace(/<i data-icon="([A-Za-z0-9]+)" data-size="(\d+)"><\/i>/g, (_m, name: string, size: string) => icon(name, Number(size)))
          .replace('__FORMPROMO_VERSION__', `v${pkg.version}`);
      },
    },
  };
}

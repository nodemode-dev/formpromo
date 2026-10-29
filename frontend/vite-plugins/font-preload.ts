import type { Plugin } from 'vite';

const FONT_FILES = ['inter-latin-400-normal', 'inter-latin-500-normal', 'inter-latin-600-normal', 'jetbrains-mono-latin-400-normal'];
const MARKER = '<meta name="formpromo-fonts">';

export function fontPreload(): Plugin {
  return {
    name: 'formpromo-font-preload',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const hrefs = ctx.bundle
          ? Object.keys(ctx.bundle)
              .filter((f) => f.endsWith('.woff2') && FONT_FILES.some((n) => f.includes(n)))
              .map((f) => `/${f}`)
          : [];
        const tags = hrefs.map((h) => `  <link rel="preload" href="${h}" as="font" type="font/woff2" crossorigin>`).join('\n');
        return html.replace(MARKER, tags);
      },
    },
  };
}

import { defineConfig, type Plugin } from 'vite';
import { icon } from './src/ui/icons.ts';

const FRONTEND_PORT = 5350;
const BACKEND_PORT = Number(process.env.FORMPROMO_PORT) || 8350;
const engine = `http://127.0.0.1:${BACKEND_PORT}`;
const proxy = {
  '/api': { target: engine, changeOrigin: true, ws: true },
  '/mcp': { target: engine, changeOrigin: true },
};

const FONT_FILES = ['inter-latin-400-normal', 'inter-latin-500-normal', 'inter-latin-600-normal', 'jetbrains-mono-latin-400-normal'];

function staticShell(): Plugin {
  return {
    name: 'formpromo-static-shell',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html.replace(/<i data-icon="([A-Za-z0-9]+)" data-size="(\d+)"><\/i>/g, (_m, name: string, size: string) => icon(name, Number(size)));
      },
    },
  };
}

function fontPreload(): Plugin {
  return {
    name: 'formpromo-font-preload',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        let hrefs: string[];
        if (ctx.bundle) {
          hrefs = Object.keys(ctx.bundle)
            .filter((f) => f.endsWith('.woff2') && FONT_FILES.some((n) => f.includes(n)))
            .map((f) => `/${f}`);
        } else {
          hrefs = FONT_FILES.map((n) => `/node_modules/@fontsource/${n.startsWith('inter') ? 'inter' : 'jetbrains-mono'}/files/${n}.woff2`);
        }
        const tags = hrefs.map((h) => `  <link rel="preload" href="${h}" as="font" type="font/woff2" crossorigin>`).join('\n');
        return html.replace('<!--fonts-->', tags);
      },
    },
  };
}

export default defineConfig({
  root: '.',
  publicDir: 'public',
  plugins: [staticShell(), fontPreload()],
  server: {
    port: FRONTEND_PORT,
    host: false,
    strictPort: true,
    proxy,
  },
  preview: {
    port: FRONTEND_PORT + 1,
    host: false,
    strictPort: true,
    proxy,
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
  },
});

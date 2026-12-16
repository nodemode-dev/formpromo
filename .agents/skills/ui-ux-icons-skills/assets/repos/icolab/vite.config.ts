import { defineConfig } from 'vite';

// Static SPA. Icon data lives in public/data and is fetched at runtime
// (lazy per set) so the initial bundle stays tiny and there are no
// build-time transforms of the 22MB corpus.
export default defineConfig({
  base: './',
  build: {
    target: 'es2021',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 800,
  },
  server: {
    port: 5173,
    host: false,
  },
});

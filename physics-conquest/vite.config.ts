/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const single = process.env.SINGLE === '1';

/** Emits sw.js that precaches every built file, so the hosted game keeps working offline. */
function serviceWorker(): Plugin {
  return {
    name: 'pc-service-worker',
    apply: 'build',
    generateBundle(_opts, bundle) {
      const files = ['./', './index.html', ...Object.keys(bundle).map((f) => `./${f}`)];
      const version = Date.now().toString(36);
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `const CACHE = 'physics-conquest-${version}';
const ASSETS = ${JSON.stringify(files)};
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((res) => {
    const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res;
  }).catch(() => caches.match('./index.html'))));
});
`,
      });
    },
  };
}

// base './' lets the built game run from any folder or sub-path.
// `npm run build:single` produces ONE self-contained HTML file that works by double-clicking (no server, no internet).
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), single ? viteSingleFile() : serviceWorker()],
  build: { target: 'es2020', chunkSizeWarningLimit: 4000, outDir: single ? 'dist-single' : 'dist', assetsInlineLimit: single ? 100_000_000 : 4096 },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});

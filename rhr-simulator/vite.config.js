import { defineConfig } from 'vite';

// base './' makes the production build work from any folder or static host.
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
  server: { open: true },
});

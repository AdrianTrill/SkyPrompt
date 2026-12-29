import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './', // works at any address, e.g. a GitHub Pages project page
  envDir: false, // the page must never see .env, which holds a private address
  build: { target: 'es2023', chunkSizeWarningLimit: 1000 }, // three.js is most of it
  worker: { format: 'es' },
  test: { include: ['tests/**/*.test.ts'] },
});

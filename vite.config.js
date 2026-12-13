import { defineConfig } from 'vite';

// Relative base so the built game also runs from `npm run preview` or any static host.
export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 900,
  },
  server: { port: 5173 },
  preview: { port: 4173 },
});

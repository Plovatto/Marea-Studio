import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [tailwindcss()],
  resolve: {
    alias: {
      'virtual:marea-messages': fileURLToPath(
        new URL('../app/i18n/messages-stub.ts', import.meta.url),
      ),
      'virtual:marea-site-messages': fileURLToPath(
        new URL('../app/i18n/site-messages-stub.ts', import.meta.url),
      ),
    },
  },
  build: {
    outDir: 'perf/dist',
    emptyOutDir: true,
    rolldownOptions: { input: 'perf/index.html' },
  },
  preview: { port: 5175, strictPort: true },
});

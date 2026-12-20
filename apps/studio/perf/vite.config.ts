import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [tailwindcss()],
  build: {
    outDir: 'perf/dist',
    emptyOutDir: true,
    rolldownOptions: { input: 'perf/index.html' },
  },
  preview: { port: 5175, strictPort: true },
});

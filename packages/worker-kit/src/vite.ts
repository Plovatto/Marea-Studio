import { cloudflare } from '@cloudflare/vite-plugin';
import { reactRouter } from '@react-router/dev/vite';
import { defineConfig } from 'vite';

export function appViteConfig(port: number) {
  return defineConfig({
    plugins: [
      cloudflare({ viteEnvironment: { name: 'ssr' }, inspectorPort: port + 4000 }),
      reactRouter(),
    ],
    server: { port, strictPort: true },
  });
}

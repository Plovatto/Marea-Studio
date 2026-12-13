import { cloudflare } from '@cloudflare/vite-plugin';
import { reactRouter } from '@react-router/dev/vite';
import { defineConfig, type PluginOption } from 'vite';

export function appViteConfig(port: number, plugins: PluginOption[] = []) {
  return defineConfig({
    plugins: [
      cloudflare({
        viteEnvironment: { name: 'ssr' },
        inspectorPort: port + 4000,
        persistState: { path: '../../.wrangler/state' },
      }),
      reactRouter(),
      ...plugins,
    ],
    server: { port, strictPort: true },
  });
}

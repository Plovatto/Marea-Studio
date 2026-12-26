import { appViteConfig } from '@marea/worker-kit/vite';
import { mergeConfig } from 'vite';
import { sitePartsPlugin } from './vite-parts.ts';

export default mergeConfig(appViteConfig(5174, [sitePartsPlugin()]), {
  optimizeDeps: { entries: ['client/*.{ts,tsx}'] },
  worker: { format: 'es' },
});

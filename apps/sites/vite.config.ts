import { appViteConfig } from '@marea/worker-kit/vite';
import { mergeConfig } from 'vite';
import { siteBuildPlugin } from './vite-build.ts';
import { fontStylesPlugin } from './vite-fonts.ts';
import { sitePartsPlugin } from './vite-parts.ts';

export default mergeConfig(
  appViteConfig(5174, [sitePartsPlugin(), fontStylesPlugin(), siteBuildPlugin()]),
  {
    optimizeDeps: { entries: ['client/*.{ts,tsx}'] },
    worker: { format: 'es' },
  },
);

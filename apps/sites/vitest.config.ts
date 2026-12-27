import { reactRouter } from '@react-router/dev/vite';
import { workerTestConfig } from '@marea/worker-kit/vitest';
import { fontStylesPlugin } from './vite-fonts.ts';
import { sitePartsPlugin } from './vite-parts.ts';

export default workerTestConfig(
  { wrangler: { configPath: './wrangler.jsonc' } },
  [reactRouter(), sitePartsPlugin(), fontStylesPlugin()],
  { testTimeout: 30_000 },
);

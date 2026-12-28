import { reactRouter } from '@react-router/dev/vite';
import { workerTestConfig } from '@marea/worker-kit/vitest';
import { siteBuildPlugin } from './vite-build.ts';
import { fontStylesPlugin } from './vite-fonts.ts';
import { sitePartsPlugin } from './vite-parts.ts';

export default workerTestConfig(
  { wrangler: { configPath: './wrangler.jsonc' } },
  [reactRouter(), sitePartsPlugin(), fontStylesPlugin(), siteBuildPlugin()],
  { testTimeout: 30_000 },
);

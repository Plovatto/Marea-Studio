import { reactRouter } from '@react-router/dev/vite';
import { workerTestConfig } from '@marea/worker-kit/vitest';
import { sitePartsPlugin } from './vite-parts.ts';

export default workerTestConfig(
  { wrangler: { configPath: './wrangler.jsonc' } },
  [reactRouter(), sitePartsPlugin()],
  { testTimeout: 30_000 },
);

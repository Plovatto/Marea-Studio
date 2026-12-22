import { reactRouter } from '@react-router/dev/vite';
import { d1TestMigrations, workerTestConfig } from '@marea/worker-kit/vitest';

export default workerTestConfig(
  {
    wrangler: { configPath: './wrangler.jsonc' },
    miniflare: { bindings: { __TEST_MIGRATIONS: await d1TestMigrations() } },
  },
  [reactRouter()],
);

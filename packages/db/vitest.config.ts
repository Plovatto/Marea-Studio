import { readD1Migrations } from '@cloudflare/vitest-plugin';
import { workerTestConfig } from '@marea/worker-kit/vitest';
import { fileURLToPath } from 'node:url';

const migrations = await readD1Migrations(
  fileURLToPath(new URL('./migrations', import.meta.url).href),
);

export default workerTestConfig({
  miniflare: {
    compatibilityDate: '2026-12-01',
    compatibilityFlags: ['nodejs_compat'],
    d1Databases: ['DB'],
    bindings: { TEST_MIGRATIONS: migrations },
  },
});

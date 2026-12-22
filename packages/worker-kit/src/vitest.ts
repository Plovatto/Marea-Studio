import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { fileURLToPath } from 'node:url';
import { defineConfig, type ViteUserConfig } from 'vitest/config';

export function workerTestConfig(
  options: Parameters<typeof cloudflareTest>[0],
  plugins: ViteUserConfig['plugins'] = [],
  test: ViteUserConfig['test'] = {},
) {
  return defineConfig({ plugins: [...plugins, cloudflareTest(options)], test });
}

export const d1TestMigrations = () =>
  readD1Migrations(fileURLToPath(new URL('../../db/migrations', import.meta.url).href));

import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig, type ViteUserConfig } from 'vitest/config';

export function workerTestConfig(
  options: Parameters<typeof cloudflareTest>[0],
  plugins: ViteUserConfig['plugins'] = [],
  test: ViteUserConfig['test'] = {},
) {
  return defineConfig({ plugins: [...plugins, cloudflareTest(options)], test });
}

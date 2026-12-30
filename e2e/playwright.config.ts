import { defineConfig, devices } from '@playwright/test';
import { prepareLogs, SITES_LOG, STUDIO_LOG } from './support/dev-log.ts';

prepareLogs();

const devServer = (app: 'studio' | 'sites', port: number, log: string) => ({
  command: `pnpm --filter @marea/${app} dev > "${log}" 2>&1`,
  url: `http://localhost:${String(port)}/_health`,
  reuseExistingServer: false,
  timeout: 180_000,
});

export default defineConfig({
  testDir: './tests',
  globalSetup: './support/warm-up.ts',
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  timeout: 180_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    locale: 'en-US',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: [
    devServer('studio', 5173, STUDIO_LOG),
    devServer('sites', 5174, SITES_LOG),
    {
      command: 'pnpm --filter @marea/studio benchmark',
      url: 'http://localhost:5175/perf/index.html',
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});

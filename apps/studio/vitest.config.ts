import { readD1Migrations } from '@cloudflare/vitest-plugin';
import { reactRouter } from '@react-router/dev/vite';
import { workerTestConfig } from '@marea/worker-kit/vitest';
import { fileURLToPath } from 'node:url';
import { studioLocaleSlices } from './locale-slices.plugin.ts';

const migrations = await readD1Migrations(
  fileURLToPath(new URL('../../packages/db/migrations', import.meta.url).href),
);

export default workerTestConfig(
  {
    wrangler: { configPath: './wrangler.jsonc' },
    miniflare: {
      bindings: {
        __TEST_MIGRATIONS: migrations,
        BETTER_AUTH_URL: 'https://studio.test',
        BETTER_AUTH_SECRET: 'test-secret-with-at-least-32-characters',
        GOOGLE_CLIENT_ID: 'test-client',
        GOOGLE_CLIENT_SECRET: 'test-client-secret',
        RESEND_API_KEY: 'test-resend-key',
        EMAIL_FROM: 'from@studio.test',
        TURNSTILE_SITE_KEY: 'test-site-key',
        TURNSTILE_SECRET_KEY: 'test-turnstile-secret',
        MASTER_ENCRYPTION_KEY: 'BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc=',
        GEMINI_API_KEY: '',
        CF_API_TOKEN: 'test-cloudflare-token-0123456789',
        CF_ZONE_ID: 'a'.repeat(32),
      },
    },
  },
  [reactRouter(), studioLocaleSlices()],
  { testTimeout: 30_000, include: ['test/**/*.test.ts'] },
);

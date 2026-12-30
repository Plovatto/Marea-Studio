import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      'virtual:marea-messages': fileURLToPath(
        new URL('app/i18n/messages-stub.ts', import.meta.url),
      ),
      'virtual:marea-site-messages': fileURLToPath(
        new URL('app/i18n/site-messages-stub.ts', import.meta.url),
      ),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['app/**/*.test.{ts,tsx}'],
    setupFiles: ['app/test-setup.ts'],
    execArgv: ['--no-experimental-webstorage'],
  },
});

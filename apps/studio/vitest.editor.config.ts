import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['app/**/*.test.{ts,tsx}'],
    setupFiles: ['app/i18n/site-messages.ts'],
    execArgv: ['--no-experimental-webstorage'],
  },
});

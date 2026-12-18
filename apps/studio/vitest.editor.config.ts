import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['app/features/**/*.test.{ts,tsx}'],
    execArgv: ['--no-experimental-webstorage'],
  },
});

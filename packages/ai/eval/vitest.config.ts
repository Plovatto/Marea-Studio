import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['eval/*.eval.ts'],
    reporters: ['dot'],
    maxWorkers: 1,
    disableConsoleIntercept: true,
  },
});

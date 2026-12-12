import { workerTestConfig } from './src/vitest.ts';

export default workerTestConfig({
  miniflare: { compatibilityDate: '2026-12-01', compatibilityFlags: ['nodejs_compat'] },
});

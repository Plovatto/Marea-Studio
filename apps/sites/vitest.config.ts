import { reactRouter } from '@react-router/dev/vite';
import { workerTestConfig } from '@marea/worker-kit/vitest';

export default workerTestConfig({ wrangler: { configPath: './wrangler.jsonc' } }, [reactRouter()]);

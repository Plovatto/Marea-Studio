import { env } from 'cloudflare:workers';
import { createWorker, requireEnv } from '@marea/worker-kit';
import { refreshDailyQuota } from '../app/ai/credits.server.ts';
import { syncHeldHosts } from '../app/sites/hosts.server.ts';
import { parseEnv } from './env.ts';

const TURNSTILE = 'https://challenges.cloudflare.com';

const worker = createWorker(
  () => import('virtual:react-router/server-build'),
  import.meta.env.MODE,
  { scripts: [TURNSTILE], frames: [TURNSTILE], forms: ['https://accounts.google.com'] },
);

export default {
  ...requireEnv(() => parseEnv(env), worker),
  scheduled: (_controller: ScheduledController, _env: unknown, context: ExecutionContext) => {
    const now = Date.now();
    context.waitUntil(syncHeldHosts(now));
    context.waitUntil(refreshDailyQuota(now));
  },
};

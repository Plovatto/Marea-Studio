import { env } from 'cloudflare:workers';
import { createWorker, requireEnv } from '@marea/worker-kit';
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
    context.waitUntil(syncHeldHosts(Date.now()));
  },
};

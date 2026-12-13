import { env } from 'cloudflare:workers';
import { createWorker } from '@marea/worker-kit';
import { parseEnv } from './env.ts';

parseEnv(env);

export default createWorker(
  () => import('virtual:react-router/server-build'),
  import.meta.env.MODE,
  { inlineScripts: false, referrerPolicy: 'strict-origin-when-cross-origin' },
);

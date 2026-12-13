import { env } from 'cloudflare:workers';
import { createWorker } from '@marea/worker-kit';
import { parseEnv } from './env.ts';

parseEnv(env);

const TURNSTILE = 'https://challenges.cloudflare.com';

export default createWorker(
  () => import('virtual:react-router/server-build'),
  import.meta.env.MODE,
  { scripts: [TURNSTILE], frames: [TURNSTILE], forms: ['https://accounts.google.com'] },
);

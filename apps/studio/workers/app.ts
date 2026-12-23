import { env } from 'cloudflare:workers';
import { createWorker, requireEnv, type SecurityOptions } from '@marea/worker-kit';
import { FRAME_ANCESTOR_HEADER } from '../app/apps/check-frame.server.tsx';
import { refreshDailyQuota } from '../app/ai/credits.server.ts';
import { syncHeldHosts } from '../app/sites/hosts.server.ts';
import { parseEnv } from './env.ts';

const TURNSTILE = 'https://challenges.cloudflare.com';

const CHECK_FRAME_PATH = '/verificar/';

const needsCaptcha = (pathname: string) =>
  pathname === '/entrar' || pathname === '/entrar/' || pathname.startsWith(CHECK_FRAME_PATH);

function security(request: Request, headers: Headers): SecurityOptions {
  const ancestor = headers.get(FRAME_ANCESTOR_HEADER);
  headers.delete(FRAME_ANCESTOR_HEADER);
  const captcha = needsCaptcha(new URL(request.url).pathname);
  return {
    forms: ['https://accounts.google.com'],
    ...(captcha ? { scripts: [TURNSTILE], frames: [TURNSTILE] } : {}),
    ...(ancestor
      ? { frameAncestors: [ancestor], referrerPolicy: 'strict-origin-when-cross-origin' }
      : {}),
  };
}

const worker = createWorker(
  () => import('virtual:react-router/server-build'),
  import.meta.env.MODE,
  security,
);

export default {
  ...requireEnv(() => parseEnv(env), worker),
  scheduled: (_controller: ScheduledController, _env: unknown, context: ExecutionContext) => {
    const now = Date.now();
    context.waitUntil(syncHeldHosts(now));
    context.waitUntil(refreshDailyQuota(now));
  },
};

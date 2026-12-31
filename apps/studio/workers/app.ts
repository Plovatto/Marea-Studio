import { env } from 'cloudflare:workers';
import { createWorker, requireEnv, type SecurityOptions } from '@marea/worker-kit';
import { sendContactNotices } from '../app/apps/contact-notice.server.ts';
import { purgeAuthData } from '../app/apps/auth-retention.server.ts';
import { sweepBookings } from '../app/apps/booking-retention.server.ts';
import { purgeOldMessages } from '../app/apps/contact-retention.server.ts';
import { purgeOldStatistics } from '../app/apps/statistics-retention.server.ts';
import { FRAME_ANCESTOR_HEADER } from '../app/apps/check-frame.server.tsx';
import { refreshDailyQuota } from '../app/ai/credits.server.ts';
import { syncDomains } from '../app/domains/domains.server.ts';
import { syncHeldHosts } from '../app/sites/hosts.server.ts';
import { parseEnv } from './env.ts';

const TURNSTILE = 'https://challenges.cloudflare.com';

const segmentsOf = (pathname: string) => pathname.toLowerCase().split('/').filter(Boolean);

function security(request: Request, headers: Headers): SecurityOptions {
  const ancestor = headers.get(FRAME_ANCESTOR_HEADER);
  headers.delete(FRAME_ANCESTOR_HEADER);
  const [first, ...rest] = segmentsOf(new URL(request.url).pathname);
  const framed = first === 'verificar' && rest.length === 1;
  const { IMAGES_PUBLIC_ORIGIN: images } = parseEnv(env);
  const captcha = framed || (first === 'entrar' && rest.length === 0);
  return {
    forms: ['https://accounts.google.com'],
    ...(images ? { images: [images] } : {}),
    ...(captcha ? { scripts: [TURNSTILE], frames: [TURNSTILE] } : {}),
    ...(framed && ancestor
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
    context.waitUntil(syncDomains(now));
    context.waitUntil(refreshDailyQuota(now));
    context.waitUntil(purgeOldMessages(now));
    context.waitUntil(purgeOldStatistics(now));
    context.waitUntil(sweepBookings(now));
    context.waitUntil(purgeAuthData(now));
    context.waitUntil(sendContactNotices(now));
  },
};

import { env } from 'cloudflare:workers';
import { addressOf } from '@marea/schema';
import { parseEnv } from '../../workers/env.ts';
import { hostAt, slugOfRequest } from '../page/serve.ts';
import { subscribe } from '../plans/subscribe.ts';
import type { Route } from './+types/plans-subscribe';

async function siteOf(request: Request) {
  const slug = slugOfRequest(new URL(request.url));
  const target = slug ? await hostAt(addressOf(slug)) : undefined;
  return target?.redirectTo === undefined ? target?.siteId : undefined;
}

export const action = async ({ request }: Route.ActionArgs) =>
  subscribe(request, await siteOf(request), { env: parseEnv(env), now: Date.now });

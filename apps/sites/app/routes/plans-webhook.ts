import { env } from 'cloudflare:workers';
import { parseEnv } from '../../workers/env.ts';
import { receiveAsaasEvent } from '../plans/webhook.ts';
import type { Route } from './+types/plans-webhook';

export const action = ({ request, params }: Route.ActionArgs) =>
  receiveAsaasEvent(request, params.siteId, { env: parseEnv(env), now: Date.now });

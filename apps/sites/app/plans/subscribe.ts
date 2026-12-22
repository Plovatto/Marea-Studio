import {
  asaasEnvironmentSchema,
  asaasSecretBinding,
  firstDueDate,
  quotePlan,
  startAsaasSubscription,
  subscribeSchema,
} from '@marea/apps-kit';
import { decryptSecret } from '@marea/crypto';
import {
  consumeDailyLimit,
  consumeLimit,
  DbError,
  dropUnlinkedSubscriber,
  linkAsaasSubscription,
  openSiteScope,
  readSiteAppSecret,
  startSubscriber,
} from '@marea/db';
import { createHttpClient, passesTurnstile, TURNSTILE_HOST } from '@marea/http';
import { publishedKey } from '@marea/schema';
import type { SitesEnv } from '../../workers/env.ts';
import { parseJson, readBody, refuse } from './respond.ts';

const MAX_BODY_BYTES = 4096;
const HOUR_MS = 60 * 60 * 1000;
const PER_IP_PER_HOUR = 10;
const PER_SITE_PER_DAY = 100;
const APP_ID = 'plans';

export interface PlansDeps {
  env: SitesEnv;
  now: () => number;
  fetcher?: typeof fetch;
}

async function asaasAccount(deps: PlansDeps, siteId: string, masterKey: string) {
  const scope = openSiteScope({ d1: deps.env.DB, now: deps.now });
  const stored = await readSiteAppSecret(scope, siteId, APP_ID);
  const environment = asaasEnvironmentSchema.safeParse(stored?.environment);
  if (!stored || !environment.success) return undefined;
  const apiKey = await decryptSecret(masterKey, stored.ciphertext, asaasSecretBinding(siteId));
  return apiKey ? { apiKey, environment: environment.data, fetcher: deps.fetcher } : undefined;
}

async function admitVisitor(request: Request, siteId: string, deps: PlansDeps) {
  const { env } = deps;
  if (!env.TURNSTILE_SECRET_KEY || !env.MASTER_ENCRYPTION_KEY) {
    return refuse(503, 'subscribe.unavailable');
  }
  const body = await readBody(request, MAX_BODY_BYTES);
  if (body === 'too_large') return refuse(413, 'request.invalid');
  const input = subscribeSchema.safeParse(body);
  if (!input.success) return refuse(400, 'request.invalid');
  const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
  const http = createHttpClient([TURNSTILE_HOST], deps.fetcher);
  const human = await passesTurnstile(http, {
    secret: env.TURNSTILE_SECRET_KEY,
    token: input.data.turnstile,
    ip,
  }).catch(() => false);
  if (!human) return refuse(400, 'captcha.failed');
  const now = deps.now();
  const perIp = { key: `subscribe:ip:${ip}`, max: PER_IP_PER_HOUR, windowMs: HOUR_MS, now };
  if (!(await consumeLimit(env.DB, perIp))) return refuse(429, 'request.rate_limited');
  const perSite = { key: `subscribe:site:${siteId}`, max: PER_SITE_PER_DAY, now };
  if (!(await consumeDailyLimit(env.DB, perSite))) return refuse(429, 'request.rate_limited');
  return { input: input.data, masterKey: env.MASTER_ENCRYPTION_KEY, now };
}

export async function subscribe(
  request: Request,
  siteId: string | undefined,
  deps: PlansDeps,
): Promise<Response> {
  if (request.headers.get('origin') !== new URL(request.url).origin) {
    return refuse(403, 'request.forbidden');
  }
  if (!siteId) return refuse(404, 'site.not_found');
  const admitted = await admitVisitor(request, siteId, deps);
  if (admitted instanceof Response) return admitted;
  const { input, masterKey, now } = admitted;
  const { env } = deps;
  const published = await (await env.BUCKET.get(publishedKey(siteId)))?.text();
  const quote = published === undefined ? undefined : quotePlan(parseJson(published), input);
  const account = quote && (await asaasAccount(deps, siteId, masterKey));
  if (!quote || !account) return refuse(409, 'subscribe.unavailable');
  const scope = openSiteScope({ d1: env.DB, now: deps.now });
  const { planId, cycle, name, email, document } = input;
  let started: Awaited<ReturnType<typeof startSubscriber>>;
  try {
    started = await startSubscriber(scope, siteId, {
      planId,
      cycle,
      name,
      email,
      amountMinor: quote.amountMinor,
      trialDays: quote.trialDays,
    });
  } catch (error) {
    if (error instanceof DbError && error.code === 'CONFLICT') {
      return refuse(409, 'subscribe.duplicate');
    }
    throw error;
  }
  const result = await startAsaasSubscription(account, {
    subscriberId: started.id,
    name,
    email,
    document,
    cycle,
    amountMinor: quote.amountMinor,
    nextDueDate: firstDueDate(now, quote.trialDays),
    askCard: quote.askCard,
    description: quote.planName,
  });
  if (!result.ok) {
    await dropUnlinkedSubscriber(scope, siteId, started.id);
    return result.reason === 'rejected'
      ? refuse(400, 'subscribe.rejected')
      : refuse(502, 'asaas.unavailable');
  }
  const { customerId, subscriptionId } = result;
  await linkAsaasSubscription(scope, siteId, started.id, { customerId, subscriptionId });
  return Response.json(
    { ok: true, status: started.status },
    { status: 201, headers: { 'cache-control': 'no-store' } },
  );
}

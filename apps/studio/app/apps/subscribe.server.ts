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
import { addressOf, hostKey, publishedKey, readHost, slugOfHost } from '@marea/schema';
import { parseJson, readBody, refuse } from './public-response.server.ts';

const MAX_BODY_BYTES = 4096;
const HOUR_MS = 60 * 60 * 1000;
const PER_IP_PER_HOUR = 10;
const PER_SITE_PER_DAY = 100;
const APP_ID = 'plans';

export interface PlansEnv {
  DB: D1Database;
  BUCKET: Pick<R2Bucket, 'get'>;
  SITE_HOSTS: Pick<KVNamespace, 'get'>;
  TURNSTILE_SECRET_KEY: string;
  ASAAS_WEBHOOK_TOKEN?: string | undefined;
}

export interface PlansDeps {
  env: PlansEnv;
  masterKey: string | null;
  now: () => number;
  allowLocalhost: boolean;
  fetcher?: typeof fetch;
}

interface Visitor {
  origin: string;
  hostname: string;
  siteId: string;
}

async function visitorOf(request: Request, deps: PlansDeps): Promise<Visitor | undefined> {
  const header = request.headers.get('origin');
  if (!header) return undefined;
  const origin = URL.canParse(header) ? new URL(header) : undefined;
  if (origin?.origin !== header) return undefined;
  if (origin.protocol !== 'https:' && !deps.allowLocalhost) return undefined;
  const slug = slugOfHost(origin.hostname, deps.allowLocalhost);
  if (!slug) return undefined;
  const value = await deps.env.SITE_HOSTS.get(hostKey(addressOf(slug)));
  const target = value ? readHost(value) : undefined;
  if (!target || target.redirectTo !== undefined) return undefined;
  return { origin: header, hostname: origin.hostname, siteId: target.siteId };
}

async function asaasAccount(deps: PlansDeps, siteId: string, masterKey: string) {
  const scope = openSiteScope({ d1: deps.env.DB, now: deps.now });
  const stored = await readSiteAppSecret(scope, siteId, APP_ID);
  const environment = asaasEnvironmentSchema.safeParse(stored?.environment);
  if (!stored || !environment.success) return undefined;
  const apiKey = await decryptSecret(masterKey, stored.ciphertext, asaasSecretBinding(siteId));
  return apiKey ? { apiKey, environment: environment.data, fetcher: deps.fetcher } : undefined;
}

async function admitVisitor(request: Request, visitor: Visitor, deps: PlansDeps) {
  const { env, masterKey } = deps;
  if (!masterKey) return refuse(503, 'subscribe.unavailable');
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
    hostname: visitor.hostname,
  }).catch(() => false);
  if (!human) return refuse(400, 'captcha.failed');
  const now = deps.now();
  const perIp = { key: `subscribe:ip:${ip}`, max: PER_IP_PER_HOUR, windowMs: HOUR_MS, now };
  if (!(await consumeLimit(env.DB, perIp))) return refuse(429, 'request.rate_limited');
  const perSite = { key: `subscribe:site:${visitor.siteId}`, max: PER_SITE_PER_DAY, now };
  if (!(await consumeDailyLimit(env.DB, perSite))) return refuse(429, 'request.rate_limited');
  return { input: input.data, masterKey, now };
}

async function enroll(request: Request, visitor: Visitor, deps: PlansDeps): Promise<Response> {
  const admitted = await admitVisitor(request, visitor, deps);
  if (admitted instanceof Response) return admitted;
  const { input, masterKey, now } = admitted;
  const { siteId } = visitor;
  const published = await (await deps.env.BUCKET.get(publishedKey(siteId)))?.text();
  const quote = published === undefined ? undefined : quotePlan(parseJson(published), input);
  const account = quote && (await asaasAccount(deps, siteId, masterKey));
  if (!quote || !account) return refuse(409, 'subscribe.unavailable');
  const scope = openSiteScope({ d1: deps.env.DB, now: deps.now });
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
  const link = { customerId: result.customerId, subscriptionId: result.subscriptionId };
  const linked = await linkAsaasSubscription(scope, siteId, started.id, link).catch(() => false);
  if (!linked) console.error('subscriber link deferred to the Asaas webhook');
  return Response.json(
    { ok: true, status: started.status },
    { status: 201, headers: { 'cache-control': 'no-store' } },
  );
}

export async function subscribe(request: Request, deps: PlansDeps): Promise<Response> {
  const visitor = await visitorOf(request, deps);
  if (!visitor) return refuse(403, 'request.forbidden');
  const response = await enroll(request, visitor, deps);
  response.headers.set('access-control-allow-origin', visitor.origin);
  response.headers.set('vary', 'origin');
  return response;
}

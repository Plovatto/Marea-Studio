import { publishedMainLanguage } from '@marea/apps-kit';
import {
  consumeDailyLimit,
  consumeLimit,
  findActiveDomainSite,
  openSiteScope,
  visitorRequestSeen,
  type SiteScope,
  type VisitorForm,
} from '@marea/db';
import { createHttpClient, passesTurnstile, TURNSTILE_HOST } from '@marea/http';
import {
  addressOf,
  CHECK_ACTION,
  hostKey,
  LIMITS,
  parseCustomHostname,
  publishedKey,
  publishedLanguageKey,
  readHost,
  slugOfHost,
} from '@marea/schema';
import { logFailure } from '@marea/worker-kit';
import type { z } from 'zod';
import { parseJson, refuse } from '../lib/responses.server.ts';
import { readBody } from './public-response.server.ts';
import {
  productFormsClosed,
  spendProductForm,
  spendProductFormSource,
} from './visitor-limits.server.ts';
import { ipOf, sourceKeyOf } from './visitor-source.server.ts';

const HOUR_MS = 60 * 60 * 1000;

export interface VisitorEnv {
  DB: D1Database;
  SITE_HOSTS: Pick<KVNamespace, 'get'>;
  TURNSTILE_SECRET_KEY: string;
  BETTER_AUTH_URL: string;
}

export interface VisitorDeps {
  env: VisitorEnv;
  now: () => number;
  allowLocalhost: boolean;
  fetcher?: typeof fetch;
}

export const FORM_LIMITS = {
  perIpPerHour: LIMITS.visitorFormPerIpPerHour,
  perSitePerDay: LIMITS.visitorFormPerSitePerDay,
  product: true,
} as const;

export const onceBy = (form: VisitorForm) => ({
  form,
  requestId: (input: { requestId: string }) => input.requestId,
});

interface PublishedEnv extends VisitorEnv {
  BUCKET: Pick<R2Bucket, 'get' | 'head'>;
}

export interface PublishedDeps extends VisitorDeps {
  env: PublishedEnv;
}

export async function readPublishedJson(
  deps: PublishedDeps,
  siteId: string,
  language?: string,
): Promise<unknown> {
  const key =
    language === undefined ? publishedKey(siteId) : publishedLanguageKey(siteId, language);
  const text = await (await deps.env.BUCKET.get(key))?.text();
  return text === undefined ? undefined : parseJson(text);
}

export async function readPublishedPage(
  deps: PublishedDeps,
  siteId: string,
  language: string,
): Promise<{ page: unknown } | undefined> {
  const main = await readPublishedJson(deps, siteId);
  const mainLanguage = publishedMainLanguage(main);
  if (mainLanguage === undefined) return undefined;
  return {
    page: language === mainLanguage ? main : await readPublishedJson(deps, siteId, language),
  };
}

export interface Visitor {
  origin: string;
  siteId: string;
}

interface VisitorRules<Input> {
  scope: string;
  schema: z.ZodType<Input>;
  tokenOf: (input: Input) => string;
  maxBodyBytes: number;
  perIpPerHour: number;
  perSitePerDay: number;
  perIpPerDay?: number;
  product?: boolean;
  once?: { form: VisitorForm; requestId: (input: Input) => string };
}

async function customSiteOfOrigin(
  origin: URL,
  deps: { env: Pick<VisitorEnv, 'SITE_HOSTS' | 'DB'> },
): Promise<Visitor | undefined> {
  const hostname = parseCustomHostname(origin.hostname);
  if (hostname === undefined || origin.origin !== `https://${hostname}`) return undefined;
  const value = await deps.env.SITE_HOSTS.get(hostKey(hostname));
  const target = value ? readHost(value) : undefined;
  if (!target || target.redirectTo !== undefined) return undefined;
  const siteId = await findActiveDomainSite(openSiteScope({ d1: deps.env.DB }), hostname);
  return siteId !== undefined && siteId === target.siteId
    ? { origin: origin.origin, siteId }
    : undefined;
}

export async function siteOfOrigin(
  header: string | null,
  deps: Pick<VisitorDeps, 'allowLocalhost'> & { env: Pick<VisitorEnv, 'SITE_HOSTS' | 'DB'> },
): Promise<Visitor | undefined> {
  if (!header) return undefined;
  const origin = URL.canParse(header) ? new URL(header) : undefined;
  if (origin?.origin !== header) return undefined;
  if (origin.protocol !== 'https:' && !deps.allowLocalhost) return undefined;
  const slug = slugOfHost(origin.hostname, deps.allowLocalhost);
  if (!slug) return customSiteOfOrigin(origin, deps);
  if (!deps.allowLocalhost && header !== `https://${addressOf(slug)}`) return undefined;
  const value = await deps.env.SITE_HOSTS.get(hostKey(addressOf(slug)));
  const target = value ? readHost(value) : undefined;
  if (!target || target.redirectTo !== undefined) return undefined;
  return { origin: header, siteId: target.siteId };
}

async function passesVisitorCheck(
  deps: VisitorDeps,
  check: { token: string; ip: string; siteId: string },
): Promise<boolean> {
  const { env, fetcher } = deps;
  const http = createHttpClient([TURNSTILE_HOST], fetcher);
  return passesTurnstile(http, {
    secret: env.TURNSTILE_SECRET_KEY,
    token: check.token,
    ip: check.ip,
    hostname: new URL(env.BETTER_AUTH_URL).hostname,
    action: CHECK_ACTION,
    cdata: check.siteId,
  }).catch(() => false);
}

const limited = () => refuse(429, 'request.rate_limited');

async function spendLimits<Input>(
  request: Request,
  visitor: Visitor,
  deps: VisitorDeps,
  rules: VisitorRules<Input>,
  now: number,
): Promise<Response | undefined> {
  const { DB } = deps.env;
  if (rules.product && (await productFormsClosed(DB, now))) return limited();
  const source = await sourceKeyOf(request);
  const perIp = {
    key: `${rules.scope}:ip:${source}`,
    max: rules.perIpPerHour,
    windowMs: HOUR_MS,
    now,
  };
  if (!(await consumeLimit(DB, perIp))) return limited();
  if (rules.product && !(await spendProductFormSource(request, DB, now))) return limited();
  const dayKey = `${rules.scope}:ip-day:${source}`;
  const dayMax = rules.perIpPerDay;
  if (dayMax !== undefined && !(await consumeDailyLimit(DB, { key: dayKey, max: dayMax, now }))) {
    return limited();
  }
  const perSite = { key: `${rules.scope}:site:${visitor.siteId}`, max: rules.perSitePerDay, now };
  if (!(await consumeDailyLimit(DB, perSite))) return limited();
  if (rules.product && !(await spendProductForm(DB, now))) return limited();
  return undefined;
}

async function parsedVisitor<Input>(
  request: Request,
  visitor: Visitor,
  deps: VisitorDeps,
  rules: VisitorRules<Input>,
) {
  const body = await readBody(request, rules.maxBodyBytes);
  if (body === 'too_large') return refuse(413, 'request.invalid');
  const input = rules.schema.safeParse(body);
  if (!input.success) return refuse(400, 'request.invalid');
  const check = { token: rules.tokenOf(input.data), ip: ipOf(request), siteId: visitor.siteId };
  if (!(await passesVisitorCheck(deps, check))) return refuse(400, 'captcha.failed');
  return input.data;
}

async function settleLimits<Input>(
  request: Request,
  visitor: Visitor,
  deps: VisitorDeps,
  rules: VisitorRules<Input>,
  input: Input,
) {
  const now = deps.now();
  const scope = openSiteScope({ d1: deps.env.DB, now: deps.now });
  const repeated =
    rules.once !== undefined &&
    (await visitorRequestSeen(scope, rules.once.form, visitor.siteId, rules.once.requestId(input)));
  const refused = repeated ? undefined : await spendLimits(request, visitor, deps, rules, now);
  return refused ?? now;
}

export async function admitVisitor<Input>(
  request: Request,
  visitor: Visitor,
  deps: VisitorDeps,
  rules: VisitorRules<Input>,
) {
  const input = await parsedVisitor(request, visitor, deps, rules);
  if (input instanceof Response) return input;
  const settled = await settleLimits(request, visitor, deps, rules, input);
  return typeof settled === 'number' ? { input, now: settled } : settled;
}

async function admitReady<Input, Ready>(
  request: Request,
  visitor: Visitor,
  deps: VisitorDeps,
  rules: VisitorRules<Input>,
  ready: (input: Input) => Promise<Response | Ready>,
) {
  const input = await parsedVisitor(request, visitor, deps, rules);
  if (input instanceof Response) return input;
  const prepared = await ready(input);
  if (prepared instanceof Response) return prepared;
  const settled = await settleLimits(request, visitor, deps, rules, input);
  return typeof settled === 'number' ? { input, now: settled, ready: prepared } : settled;
}

export const visitorCreated = () =>
  Response.json({ ok: true }, { status: 201, headers: { 'cache-control': 'no-store' } });

interface PreparedContext {
  request: Request;
  visitor: Visitor;
  deps: PublishedDeps;
  scope: SiteScope;
}

interface StoredContext<Input, Ready> extends PreparedContext {
  input: Input;
  now: number;
  ready: Ready;
}

export function visitorForm<Input, Ready>(form: {
  rules: VisitorRules<Input>;
  prepare: (input: Input, context: PreparedContext) => Promise<Response | Ready>;
  store: (context: StoredContext<Input, Ready>) => Promise<Response>;
}) {
  const receive = async (request: Request, visitor: Visitor, deps: PublishedDeps) => {
    const scope = openSiteScope({ d1: deps.env.DB, now: deps.now });
    const context = { request, visitor, deps, scope };
    const admitted = await admitReady(request, visitor, deps, form.rules, (input) =>
      form.prepare(input, context),
    );
    if (admitted instanceof Response) return admitted;
    return form.store({ ...context, ...admitted });
  };
  return (request: Request, deps: PublishedDeps): Promise<Response> =>
    answerVisitor(request, deps, (visitor) => receive(request, visitor, deps));
}

const PREFLIGHT_SECONDS = 600;

function preflight(origin: string) {
  return new Response(null, {
    status: 204,
    headers: {
      'access-control-allow-origin': origin,
      'access-control-allow-methods': 'POST, OPTIONS',
      'access-control-allow-headers': 'content-type',
      'access-control-max-age': String(PREFLIGHT_SECONDS),
      vary: 'origin',
    },
  });
}

export async function answerVisitor(
  request: Request,
  deps: VisitorDeps,
  handle: (visitor: Visitor) => Promise<Response>,
): Promise<Response> {
  const visitor = await siteOfOrigin(request.headers.get('origin'), deps);
  if (!visitor) return refuse(403, 'request.forbidden');
  if (request.method === 'OPTIONS') return preflight(visitor.origin);
  const response = await handle(visitor).catch((error: unknown) => {
    logFailure('visitor handler failed', error, visitor.siteId);
    return refuse(500, 'error.unexpected');
  });
  response.headers.set('access-control-allow-origin', visitor.origin);
  response.headers.set('vary', 'origin');
  return response;
}

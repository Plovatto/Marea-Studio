import { publishedMainLanguage } from '@marea/apps-kit';
import { consumeDailyLimit, consumeLimit } from '@marea/db';
import { createHttpClient, passesTurnstile, TURNSTILE_HOST } from '@marea/http';
import {
  addressOf,
  CHECK_ACTION,
  hostKey,
  publishedKey,
  publishedLanguageKey,
  readHost,
  slugOfHost,
} from '@marea/schema';
import type { ErrorCode } from '@marea/i18n';
import type { z } from 'zod';
import { parseJson, readBody, refuse } from './public-response.server.ts';
import { ipOf, sourceOf } from './visitor-source.server.ts';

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

export const FORM_LIMITS = { perIpPerHour: 10, perSitePerDay: 100 } as const;

interface PublishedEnv extends VisitorEnv {
  BUCKET: Pick<R2Bucket, 'get'>;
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
}

export async function siteOfOrigin(
  header: string | null,
  deps: Pick<VisitorDeps, 'allowLocalhost'> & { env: Pick<VisitorEnv, 'SITE_HOSTS'> },
): Promise<Visitor | undefined> {
  if (!header) return undefined;
  const origin = URL.canParse(header) ? new URL(header) : undefined;
  if (origin?.origin !== header) return undefined;
  if (origin.protocol !== 'https:' && !deps.allowLocalhost) return undefined;
  const slug = slugOfHost(origin.hostname, deps.allowLocalhost);
  if (!slug) return undefined;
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

export async function admitVisitor<Input>(
  request: Request,
  visitor: Visitor,
  deps: VisitorDeps,
  rules: VisitorRules<Input>,
) {
  const body = await readBody(request, rules.maxBodyBytes);
  if (body === 'too_large') return refuse(413, 'request.invalid');
  const input = rules.schema.safeParse(body);
  if (!input.success) return refuse(400, 'request.invalid');
  const ip = ipOf(request);
  const check = { token: rules.tokenOf(input.data), ip, siteId: visitor.siteId };
  if (!(await passesVisitorCheck(deps, check))) return refuse(400, 'captcha.failed');
  const now = deps.now();
  const perIp = {
    key: `${rules.scope}:ip:${sourceOf(ip)}`,
    max: rules.perIpPerHour,
    windowMs: HOUR_MS,
    now,
  };
  if (!(await consumeLimit(deps.env.DB, perIp))) return refuse(429, 'request.rate_limited');
  const perSite = {
    key: `${rules.scope}:site:${visitor.siteId}`,
    max: rules.perSitePerDay,
    now,
  };
  if (!(await consumeDailyLimit(deps.env.DB, perSite))) return refuse(429, 'request.rate_limited');
  return { input: input.data, now };
}

export async function admitOnPage<Input extends { lang: string }>(
  request: Request,
  visitor: Visitor,
  deps: PublishedDeps,
  rules: VisitorRules<Input>,
  live: { check: (page: unknown) => boolean; error: ErrorCode },
) {
  const admitted = await admitVisitor(request, visitor, deps, rules);
  if (admitted instanceof Response) return admitted;
  const published = await readPublishedPage(deps, visitor.siteId, admitted.input.lang);
  if (published === undefined || !live.check(published.page)) return refuse(409, live.error);
  return admitted;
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
    console.error(
      'visitor handler failed',
      error instanceof Error ? error.name : 'unknown',
      visitor.siteId,
    );
    return refuse(500, 'error.unexpected');
  });
  response.headers.set('access-control-allow-origin', visitor.origin);
  response.headers.set('vary', 'origin');
  return response;
}

import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { afterEach, beforeAll, beforeEach, vi } from 'vitest';
import worker from '../workers/app.ts';
import { answerCloudflare, resetCloudflare } from './cloudflare-fake.ts';
import { answerDns, resetDns } from './dns-fake.ts';

export const ORIGIN = 'https://studio.test';
export const SESSION_COOKIE = '__Host-marea.session';

interface TestEnv {
  DB: D1Database;
  __TEST_MIGRATIONS: Parameters<typeof applyD1Migrations>[1];
}

const tables = env as unknown as TestEnv;

export const { DB } = tables;

export const rows = <T>(query: string) =>
  DB.prepare(query)
    .all<T>()
    .then((result) => result.results);

export const outbox: { to: string; subject: string; text: string }[] = [];
export const outside = {
  human: true,
  captcha: { hostname: 'studio.test', action: 'sign-in' } as Record<string, string>,
  mailStatus: 200,
  google: { sub: 'google-1', email: 'ana@example.com', email_verified: true },
  gemini: 'ok' as 'ok' | 'invalid' | 'down' | 'spent',
  geminiKeys: [] as string[],
  geminiReply: null as unknown,
  geminiAnswer: null as ((body: string) => unknown) | null,
  asaas: 'ok' as 'ok' | 'invalid' | 'down' | 'gone',
  asaasCalls: [] as { host: string; key: string; path: string; method: string; body: string }[],
  geminiGate: null as Promise<void> | null,
  geminiHeld: 0,
};

const base64url = (value: unknown) =>
  btoa(JSON.stringify(value)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');

function answerAsaas(url: URL, headers: Headers, method: string, body: string) {
  outside.asaasCalls.push({
    host: url.hostname,
    key: headers.get('access_token') ?? '',
    path: url.pathname,
    method,
    body,
  });
  if (outside.asaas === 'gone') return Response.json({}, { status: 404 });
  if (outside.asaas === 'down') return Response.json({}, { status: 503 });
  if (outside.asaas === 'invalid') return Response.json({}, { status: 401 });
  return Response.json({ balance: 0, id: 'asaas_ok', deleted: true });
}

function answerGemini(body: string, headers: Headers): Response {
  outside.geminiKeys.push(headers.get('x-goog-api-key') ?? '');
  if (outside.gemini === 'down') return Response.json({}, { status: 503 });
  if (outside.gemini === 'spent') {
    return Response.json(
      {
        error: {
          code: 429,
          details: [{ violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel' }] }],
        },
      },
      { status: 429 },
    );
  }
  if (outside.gemini === 'invalid') {
    return Response.json(
      { error: { code: 400, details: [{ reason: 'API_KEY_INVALID' }] } },
      { status: 400 },
    );
  }
  const reply = outside.geminiAnswer?.(body) ?? outside.geminiReply;
  if (reply !== null) return Response.json(reply);
  return Response.json({ candidates: [{ content: { parts: [{ text: 'ok' }] } }] });
}

function answer(
  url: URL,
  body: string,
  headers: Headers,
  method: string,
): Response | Promise<Response> {
  if (url.hostname === 'generativelanguage.googleapis.com') return answerGemini(body, headers);
  if (url.hostname === 'api.asaas.com' || url.hostname === 'api-sandbox.asaas.com') {
    return answerAsaas(url, headers, method, body);
  }
  if (url.hostname === 'cloudflare-dns.com') return answerDns(url);
  if (url.hostname === 'api.cloudflare.com') return answerCloudflare(url, headers, method, body);
  if (url.hostname === 'challenges.cloudflare.com') {
    return Response.json({ success: outside.human, ...outside.captcha });
  }
  if (url.hostname === 'api.resend.com') {
    if (outside.mailStatus === 200) outbox.push(JSON.parse(body) as (typeof outbox)[number]);
    return Response.json({}, { status: outside.mailStatus });
  }
  if (url.hostname === 'oauth2.googleapis.com') {
    const claims = { ...outside.google, name: 'Ana', aud: 'test-client' };
    return Response.json({
      access_token: 'access',
      token_type: 'Bearer',
      expires_in: 3600,
      id_token: `${base64url({ alg: 'RS256' })}.${base64url(claims)}.signature`,
    });
  }
  throw new Error(`unexpected request to ${url.hostname}`);
}

export async function resetTables() {
  await applyD1Migrations(DB, tables.__TEST_MIGRATIONS);
  await DB.batch(
    [
      'domains',
      'booking_slots',
      'bookings',
      'form_messages',
      'mailing_contacts',
      'testimonial_submissions',
      'site_stats_daily',
      'site_notices',
      'charges',
      'subscribers',
      'ai_page_runs',
      'ai_ledger',
      'ai_user_key',
      'ai_key_invite',
      'ai_usage',
      'ai_quota_config',
      'app_secrets',
      'invitation',
      'member',
      'organization',
      'email_log',
      'site_slugs',
      'site_versions',
      'site_drafts',
      'sites',
      'auth_limits',
      'kv_writes',
      'deleted_slugs',
      'verification',
      'session',
      'account',
      'user',
    ].map((table) => DB.prepare(`delete from ${table}`)),
  );
}

const WARM_UP_MS = 180_000;

export function warmUpApp() {
  beforeAll(async () => {
    await get('/');
  }, WARM_UP_MS);
}

const HELD_TRIES = 4000;

export async function untilGeminiHeld() {
  for (let tries = 0; tries < HELD_TRIES && outside.geminiHeld === 0; tries += 1) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  if (outside.geminiHeld === 0) throw new Error('the request never reached the held model call');
}

export function withApp() {
  warmUpApp();
  beforeEach(async () => {
    outbox.length = 0;
    codeCookie = '';
    outside.human = true;
    outside.captcha = { hostname: 'studio.test', action: 'sign-in' };
    outside.mailStatus = 200;
    outside.google = { sub: 'google-1', email: 'ana@example.com', email_verified: true };
    outside.gemini = 'ok';
    outside.geminiKeys.length = 0;
    outside.asaas = 'ok';
    outside.asaasCalls.length = 0;
    resetCloudflare();
    resetDns();
    outside.geminiReply = null;
    outside.geminiAnswer = null;
    outside.geminiGate = null;
    outside.geminiHeld = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const request = new Request(input, init);
      if (outside.geminiGate && request.url.includes('generativelanguage')) {
        outside.geminiHeld += 1;
        await outside.geminiGate;
      }
      return answer(new URL(request.url), await request.text(), request.headers, request.method);
    });
    await resetTables();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });
}

export function get(path: string, cookie = '', language = '') {
  return worker.fetch(
    new Request(`${ORIGIN}${path}`, { headers: { cookie, 'accept-language': language } }),
  );
}

export function post(
  path: string,
  fields: Record<string, string>,
  { cookie = '', origin = ORIGIN, ip = '203.0.113.1', language = '' } = {},
) {
  return worker.fetch(
    new Request(`${ORIGIN}${path}`, {
      method: 'POST',
      headers: { cookie, origin, 'cf-connecting-ip': ip, 'accept-language': language },
      body: new URLSearchParams(fields),
    }),
  );
}

const settings = env as unknown as Record<string, string>;

export async function withSetting(name: string, value: string, run: () => Promise<void>) {
  const before = settings[name] ?? '';
  settings[name] = value;
  try {
    await run();
  } finally {
    settings[name] = before;
  }
}

export const userId = async (email: string) =>
  (await DB.prepare('select id from user where email = ?').bind(email).first<{ id: string }>())
    ?.id ?? '';

export const cookiesOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ');

export const errorOf = async (response: Response) =>
  /data-error="([\w.]+)"/.exec(await response.text())?.[1];

export const CODE_COOKIE = '__Host-marea.code';

let codeCookie = '';

export const askCode = async (
  email = 'ana@example.com',
  ip = '203.0.113.1',
  options: { cookie?: string; language?: string } = {},
) => {
  const response = await post(
    '/entrar',
    { intent: 'send', email, 'cf-turnstile-response': 'token' },
    { ...options, ip },
  );
  codeCookie = cookiesOf(response) || codeCookie;
  return response;
};

export const fillEmailLog = (total: number) =>
  DB.batch(
    Array.from({ length: total }, (_, index) =>
      DB.prepare("insert into email_log (id, kind, sent_at) values (?, 'login_code', ?)").bind(
        `filler-${String(index)}`,
        Date.now(),
      ),
    ),
  );

export const lastCode = () => /\d{8}/.exec(outbox.at(-1)?.text ?? '')?.[0] ?? '';

export const withCode = (
  code: string,
  email = 'ana@example.com',
  { binding = codeCookie, cookie = '', ip = '203.0.113.1', language = '' } = {},
) =>
  post(
    '/entrar',
    { intent: 'verify', email, code },
    { cookie: [binding, cookie].filter(Boolean).join('; '), ip, language },
  );

export async function signInByCode(email = 'ana@example.com') {
  await askCode(email);
  return cookiesOf(await withCode(lastCode(), email));
}

export async function createOwnedSite(email = 'ana@example.com', slug = 'loja') {
  const cookie = await signInByCode(email);
  await post('/?index', { name: 'Loja', slug }, { cookie });
  const row = await DB.prepare('select id from sites where slug = ?')
    .bind(slug)
    .first<{ id: string }>();
  return { cookie, id: row?.id ?? '' };
}

export async function addMember(siteId: string, ownerCookie: string, role: string, email: string) {
  await post(`/editar/${siteId}/equipe`, { email, role }, { cookie: ownerCookie });
  const link = /\/admin\/convite\/[\w-]+/.exec(outbox.at(-1)?.text ?? '')?.[0] ?? '';
  const guest = await signInByCode(email);
  await get(link, guest);
  return guest;
}

export async function createOtherSiteMember() {
  const other = await createOwnedSite('bob@example.com', 'outra');
  await get(`/editar/${other.id}/equipe`, other.cookie);
  const intruder = await addMember(other.id, other.cookie, 'financeiro', 'fin2@example.com');
  return { other, intruder };
}

export const SUBSCRIBER = '01890000-0000-7000-8000-0000000000a1';

export const changeToPro = (cookie: string, siteId: string) =>
  post(
    `/admin/${siteId}/acao`,
    {
      back: 'assinantes',
      action: 'change_plan',
      subscriberId: SUBSCRIBER,
      choice: 'pro0000001|month',
    },
    { cookie },
  );

export async function seedSubscriber(
  siteId: string,
  status = 'active',
  subscriber = SUBSCRIBER,
  sub = 'sub_1',
) {
  await DB.batch([
    DB.prepare(
      `insert into subscribers (id, site_id, plan_id, cycle, amount_minor, currency, name, email,
        status, status_at, asaas_customer_id, asaas_subscription_id, created_at, updated_at)
       values (?, ?, 'basic00001', 'month', 4990, 'BRL', 'Caio', ?, ?, 0, 'cus_1', ?, 1, 1)`,
    ).bind(subscriber, siteId, `${subscriber.slice(-2)}@example.com`, status, sub),
  ]);
}

export const postBody = (
  path: string,
  cookie: string,
  body: BodyInit,
  origin = ORIGIN,
  type = 'application/json',
) =>
  worker.fetch(
    new Request(`${ORIGIN}${path}`, {
      method: 'POST',
      body,
      headers: { cookie, origin, 'content-type': type },
    }),
  );

export const jsonErrorOf = async (response: Response) =>
  (await response.json<{ error: string }>()).error;

export const count = async (table: 'user' | 'session' | 'account') =>
  (await DB.prepare(`select count(*) as total from ${table}`).first<{ total: number }>())?.total;

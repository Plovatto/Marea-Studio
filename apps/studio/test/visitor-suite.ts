import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublishedDeps } from '../app/apps/public-visitor.server.ts';
import { resetTables } from './setup.ts';
import {
  addressOf,
  consoleSpies,
  countingDb,
  errorOf,
  expectAnswer,
  failingDb,
  printed,
  publishPage,
  seedHostedSites,
  visitorDeps,
  visitorRequest,
  visitorTest as test,
  type TurnstileVerdict,
} from './visitor-kit.ts';

const DAY = 24 * 60 * 60 * 1000;

export interface VisitorEndpoint {
  scope: string;
  table: string;
  secret: string;
  site: string;
  other: string;
  origin: string;
  now: number;
  body: (patch?: object) => Record<string, unknown>;
  invalid: () => Record<string, unknown>;
  path: string;
  page: () => string;
  call: (request: Request, deps: ReturnType<typeof visitorDeps>) => Promise<Response>;
  turnOff: () => Promise<unknown>;
  badPatches: [string, object][];
  pages: [string, string][];
  unavailable: string;
}

const rowsOf = async (table: string, site?: string) =>
  (
    await test.DB.prepare(
      `select count(*) as total from ${table} ${site === undefined ? '' : 'where site_id = ?'}`,
    )
      .bind(...(site === undefined ? [] : [site]))
      .first<{ total: number }>()
  )?.total;

export function visitorSuite(e: VisitorEndpoint) {
  const request = (
    payload: unknown = e.body(),
    headers: Record<string, string> = {},
    method = 'POST',
  ) => visitorRequest(e.path, e.origin, payload, headers, method);
  const deps = (verdict: TurnstileVerdict = {}, patch: Partial<PublishedDeps['env']> = {}) =>
    visitorDeps(e.site, e.now, verdict, patch);
  const send = (payload: unknown = e.body(), headers: Record<string, string> = {}) =>
    e.call(request(payload, headers), deps());

  beforeEach(async () => {
    await resetTables();
    await seedHostedSites([e.site, e.other]);
    await publishPage(e.site, e.page());
    await publishPage(e.other, e.page());
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe(`${e.scope}: answer of the visitor endpoint`, () => {
    it('answers 201 with one key, no cache and a grant for the page that asked', async () => {
      const response = await send();

      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({ ok: true });
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(response.headers.get('access-control-allow-origin')).toBe(e.origin);
    });
  });
  describe(`${e.scope}: limits of the visitor endpoint`, () => {
    it('allows 10 an hour per IP and then answers 429, another IP still passes', async () => {
      for (let attempt = 0; attempt < 10; attempt += 1) {
        expect((await send(e.body())).status).toBe(201);
      }

      const over = await send();
      const elsewhere = await send(e.body(), { 'cf-connecting-ip': '198.51.100.7' });

      expect([over.status, await errorOf(over)]).toEqual([429, 'request.rate_limited']);
      expect(elsewhere.status).toBe(201);
    });

    it('counts the addresses of one IPv6 network as one visitor', async () => {
      for (let attempt = 0; attempt < 10; attempt += 1) {
        const ip = `2001:db8:0:7::${String(attempt + 1)}`;
        expect((await send(e.body(), { 'cf-connecting-ip': ip })).status).toBe(201);
      }

      const over = await send(e.body(), { 'cf-connecting-ip': '2001:db8:0:7:ffff::1' });
      const elsewhere = await send(e.body(), { 'cf-connecting-ip': '2001:db8:0:8::1' });

      expect([over.status, elsewhere.status]).toEqual([429, 201]);
    });

    it('allows 100 a day per site and then answers 429 to any IP', async () => {
      const day = new Date(e.now).toISOString().slice(0, 10);
      await test.DB.prepare('insert into auth_limits (key, count, expires_at) values (?, ?, ?)')
        .bind(`${e.scope}:site:${e.site}:${day}`, 99, e.now + DAY)
        .run();

      const last = await send(e.body(), { 'cf-connecting-ip': '198.51.100.1' });
      const over = await send(e.body(), { 'cf-connecting-ip': '198.51.100.2' });

      expect([last.status, over.status]).toEqual([201, 429]);
    });

    it('keeps its limits apart from the other visitor forms', async () => {
      for (const other of ['contact', 'newsletter', 'subscribe', 'testimonial'].filter(
        (n) => n !== e.scope,
      )) {
        await test.DB.prepare('insert into auth_limits (key, count, expires_at) values (?, ?, ?)')
          .bind(`${other}:ip:203.0.113.9`, 10, e.now + DAY)
          .run();
      }

      expect((await send()).status).toBe(201);
    });

    it('writes with six statements at most: three batches, two on its own table', async () => {
      const queries: string[] = [];

      const response = await e.call(request(), deps({}, { DB: countingDb(queries) }));

      expect(response.status).toBe(201);
      expect(queries).toHaveLength(6);
      expect(queries.filter((query) => query.includes(e.table))).toHaveLength(2);
    });
  });

  describe(`${e.scope}: requests and pages that are refused`, () => {
    it.each([
      ['an unknown key', { extra: 1 }],
      ['a short request id', { requestId: 'short' }],
      ['an empty token', { turnstile: '' }],
      ...e.badPatches,
    ])('refuses a request with %s', async (_label, patch) => {
      await expectAnswer(await send(e.body(patch)), 400, 'request.invalid');
      expect(await rowsOf(e.table)).toBe(0);
    });

    it.each([
      ['no copy of the page', undefined],
      ['a broken copy', '{"apps":'],
      ['a copy of another shape', '[]'],
      ...e.pages,
    ])('answers unavailable with %s', async (_label, json) => {
      if (json === undefined) await test.BUCKET.delete(`sites/${e.site}/published.json`);
      else await publishPage(e.site, json);

      await expectAnswer(await send(), 409, e.unavailable);
      expect(await rowsOf(e.table)).toBe(0);
    });
  });

  describe(`${e.scope}: visitor check`, () => {
    it.each([
      ['a failed check', { human: false }],
      ['a pass for another action', { action: 'sign-in' }],
      ['a pass for another site', { cdata: e.other }],
      ['a pass served on the site hostname', { servedOn: addressOf(0) }],
    ])('refuses %s without spending the limits or storing anything', async (_label, verdict) => {
      const response = await e.call(request(), deps(verdict));

      expect([response.status, await errorOf(response)]).toEqual([400, 'captcha.failed']);
      expect(await rowsOf(e.table)).toBe(0);
      expect(await rowsOf('auth_limits')).toBe(0);
    });

    it('fails closed when the check cannot be reached', async () => {
      const response = await e.call(request(), {
        ...deps(),
        fetcher: vi.fn<typeof fetch>(() => Promise.reject(new Error('offline'))),
      });

      expect([response.status, await errorOf(response)]).toEqual([400, 'captcha.failed']);
      expect(await rowsOf(e.table)).toBe(0);
    });
  });

  describe(`${e.scope}: who is asking`, () => {
    it.each([
      ['an unknown site', 'https://nobody.plovatto.dev'],
      ['a page without TLS', e.origin.replace('https:', 'http:')],
      ['an address with a port', `${e.origin}:8443`],
    ])('refuses %s and sends no CORS grant', async (_label, origin) => {
      const response = await send(e.body(), { origin });

      expect([response.status, await errorOf(response)]).toEqual([403, 'request.forbidden']);
      expect(response.headers.get('access-control-allow-origin')).toBeNull();
      expect(await rowsOf(e.table)).toBe(0);
    });

    it('answers a preflight only for a published site and sends no body', async () => {
      const granted = await e.call(request(null, {}, 'OPTIONS'), deps());
      const refused = await e.call(
        request(null, { origin: 'https://evil.test' }, 'OPTIONS'),
        deps(),
      );

      expect(granted.status).toBe(204);
      expect(granted.headers.get('access-control-allow-origin')).toBe(e.origin);
      expect(refused.status).toBe(403);
    });

    it('never files an input under another site than the one that asked', async () => {
      await e.call(
        request(e.body(), { origin: `https://${addressOf(1)}` }),
        deps({ cdata: e.other }),
      );

      expect(await rowsOf(e.table, e.site)).toBe(0);
    });

    it('takes the site from the origin and never from the body', async () => {
      const response = await e.call(
        request(e.body({ siteId: e.site }), { origin: `https://${addressOf(1)}` }),
        deps({ cdata: e.other }),
      );

      expect(response.status).toBe(400);
      expect(await rowsOf(e.table, e.site)).toBe(0);
    });
  });

  describe(`${e.scope}: what the service keeps private`, () => {
    it('logs nothing about a request that was stored or refused', async () => {
      const logs = consoleSpies();

      await send();
      await send(e.invalid());
      await e.turnOff();
      await send();

      expect(printed(logs)).not.toContain(e.secret);
    });

    it('logs only the error name and the site id when the handler fails', async () => {
      const logs = consoleSpies();

      const response = await e.call(request(), deps({}, { DB: failingDb(`boom ${e.secret}`) }));

      expect([response.status, await errorOf(response)]).toEqual([500, 'error.unexpected']);
      expect(printed(logs)).not.toContain(e.secret);
      expect(printed(logs)).toContain(e.site);
    });

    it('never echoes the input in an answer, and the answer has one key', async () => {
      const answers = [
        await send(),
        await send(e.invalid()),
        await send(e.body({ turnstile: '' })),
      ];

      for (const response of answers) {
        const text = await response.text();
        expect(text).not.toContain(e.secret);
        expect(Object.keys(JSON.parse(text) as object)).toHaveLength(1);
      }
    });

    it('puts no part of the input in a header of the answer', async () => {
      const response = await send();

      expect(JSON.stringify([...response.headers.entries()])).not.toContain(e.secret);
    });
  });

  return { request, deps, send };
}

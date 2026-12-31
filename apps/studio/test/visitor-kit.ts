import { env } from 'cloudflare:workers';
import { expect, vi } from 'vitest';
import type { PublishedDeps } from '../app/apps/public-visitor.server.ts';

export const visitorTest = env as unknown as {
  DB: D1Database;
  BUCKET: R2Bucket;
  SITE_HOSTS: KVNamespace;
};

const STUDIO = 'https://studio.test';

export interface TurnstileVerdict {
  human?: boolean;
  servedOn?: string;
  action?: string;
  cdata?: string;
}

export function turnstileOnly(siteId: string, verdict: TurnstileVerdict = {}) {
  return vi.fn<typeof fetch>((input) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.hostname !== 'challenges.cloudflare.com') {
      return Promise.reject(new Error('unexpected outbound call'));
    }
    return Promise.resolve(
      Response.json({
        success: verdict.human ?? true,
        hostname: verdict.servedOn ?? 'studio.test',
        action: verdict.action ?? 'visitor-check',
        cdata: verdict.cdata ?? siteId,
      }),
    );
  });
}

export const addressOf = (index: number) => `loja${String(index)}.plovatto.dev`;

export async function seedHostedSites(ids: readonly string[]) {
  const { DB, SITE_HOSTS } = visitorTest;
  await DB.batch([
    DB.prepare(
      "insert into user (id, name, email, created_at, updated_at) values ('ana', 'ana', 'ana@example.test', 0, 0)",
    ),
    ...ids.map((id, index) =>
      DB.prepare(
        "insert into sites (id, owner_user_id, slug, name, status, created_at) values (?, 'ana', ?, 'Loja', 'published', 0)",
      ).bind(id, `loja${String(index)}`),
    ),
  ]);
  await Promise.all(ids.map((id, index) => SITE_HOSTS.put(`host:${addressOf(index)}`, id)));
}

const bound = (target: D1Database, key: string | symbol): unknown => {
  const value: unknown = Reflect.get(target, key);
  return typeof value === 'function' ? value.bind(target) : value;
};

export function countingDb(queries: string[]): D1Database {
  return new Proxy(visitorTest.DB, {
    get(target, key): unknown {
      if (key !== 'prepare') return bound(target, key);
      return (query: string) => {
        queries.push(query);
        return target.prepare(query);
      };
    },
  });
}

export function failingDb(reason: string): D1Database {
  return new Proxy(visitorTest.DB, {
    get(target, key): unknown {
      if (key !== 'batch') return bound(target, key);
      return () => Promise.reject(new Error(reason));
    },
  });
}

export const visitorRequest = (
  path: string,
  origin: string,
  payload: unknown,
  headers: Record<string, string> = {},
  method = 'POST',
) =>
  new Request(`${STUDIO}${path}`, {
    method,
    headers: {
      origin,
      'content-type': 'text/plain;charset=UTF-8',
      'cf-connecting-ip': '203.0.113.9',
      ...headers,
    },
    body: method === 'POST' ? JSON.stringify(payload) : null,
  });

export const visitorDeps = (
  siteId: string,
  now: number,
  verdict: TurnstileVerdict = {},
  patch: Partial<PublishedDeps['env']> = {},
) => ({
  env: {
    DB: visitorTest.DB,
    BUCKET: visitorTest.BUCKET,
    SITE_HOSTS: visitorTest.SITE_HOSTS,
    TURNSTILE_SECRET_KEY: 'turnstile-secret',
    BETTER_AUTH_URL: STUDIO,
    ...patch,
  },
  now: () => now,
  allowLocalhost: false,
  fetcher: turnstileOnly(siteId, verdict),
});

export const errorOf = async (response: Response) =>
  (await response.json<{ error: string }>()).error;

export const countRows = async (table: string) =>
  (
    await visitorTest.DB.prepare(`select count(*) as total from ${table}`).first<{
      total: number;
    }>()
  )?.total;

export const publishPage = (
  siteId: string,
  json: string,
  customMetadata?: Record<string, string>,
) =>
  visitorTest.BUCKET.put(
    `sites/${siteId}/published.json`,
    json,
    customMetadata === undefined ? undefined : { customMetadata },
  );

export const consoleSpies = () =>
  (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
    vi.spyOn(console, method).mockImplementation(() => undefined),
  );

export const printed = (logs: ReturnType<typeof consoleSpies>) =>
  JSON.stringify(logs.flatMap((spy) => spy.mock.calls));

export async function expectAnswer(response: Response, status: number, code: string) {
  expect(response.status).toBe(status);
  expect(await errorOf(response)).toBe(code);
}

export async function expectInvalidAndEmpty(response: Response, stored: number | undefined) {
  await expectAnswer(response, 400, 'request.invalid');
  expect(stored).toBe(0);
}

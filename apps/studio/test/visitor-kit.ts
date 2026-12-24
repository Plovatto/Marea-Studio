import { env } from 'cloudflare:workers';
import { vi } from 'vitest';

export const visitorTest = env as unknown as {
  DB: D1Database;
  BUCKET: R2Bucket;
  SITE_HOSTS: KVNamespace;
};

export const STUDIO = 'https://studio.test';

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

import { publishedKey, LIMITS } from '@marea/schema';
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import worker from '../workers/app.ts';
import { messageId, publishedContact } from './contact-kit.ts';
import { siteJson } from './plans-site.ts';
import { createOwnedSite, DB, get, ORIGIN, outbox, outside, post, withApp } from './setup.ts';
import { publishPage } from './visitor-kit.ts';

withApp();

const FORM = 'application/x-www-form-urlencoded';
const KEY = `asaas_${'a'.repeat(30)}Z9x2`;
const BUCKET = (env as unknown as { BUCKET: R2Bucket }).BUCKET;
const REFUSED = 'request.invalid';

const encoder = new TextEncoder();
const bytesOf = (text: string) => encoder.encode(text).byteLength;
const padded = (base: string, size: number) => base + '&'.repeat(size - bytesOf(base));

interface Owner {
  cookie: string;
  id: string;
}

interface Route {
  name: string;
  path: (id: string) => string;
  limit: number;
  valid: string;
  refusal: 'page' | 'redirect';
  anonymous?: true;
  prepare?: (owner: Owner) => Promise<unknown>;
  effects?: () => Promise<unknown>;
  reached?: (response: Response, id: string) => void;
}

const count = (table: string) => async () =>
  (await DB.prepare(`select count(*) as total from ${table}`).first<{ total: number }>())?.total;

const codeOf = async (response: Response) => {
  const text = await response.text();
  return /data-error="([\w.]+)"/.exec(text)?.[1] ?? /"error":"([\w.]+)"/.exec(text)?.[1];
};

const where = (response: Response) => response.headers.get('location') ?? '';

const asaasAndPlans = async ({ cookie, id }: Owner) => {
  await post(`/editar/${id}/asaas`, { apiKey: KEY, environment: 'sandbox' }, { cookie });
  await BUCKET.put(publishedKey(id), siteJson());
  outside.asaasCalls.length = 0;
};

const contactPanel = async ({ id }: Owner) => publishPage(id, publishedContact());

const moduleRoute = (name: string, page: string): Route => ({
  name: `admin ${name} action`,
  path: (id) => `/admin/${id}/${page}/acao`,
  limit: LIMITS.panelFormBytes,
  valid: `antes=${messageId(5)}`,
  refusal: 'redirect',
  reached: (response) => {
    expect(response.status).toBe(404);
  },
});

const ROUTES: Route[] = [
  {
    name: 'sign in',
    path: () => '/entrar',
    limit: LIMITS.signInFormBytes,
    valid: 'intent=send&email=bob%40example.com&cf-turnstile-response=token',
    refusal: 'page',
    anonymous: true,
    effects: () => Promise.resolve(outbox.length),
    reached: () => {
      expect(outbox.at(-1)?.to).toBe('bob@example.com');
    },
  },
  {
    name: 'language',
    path: () => '/idioma',
    limit: LIMITS.languageFormBytes,
    valid: 'locale=en',
    refusal: 'page',
    anonymous: true,
    reached: (response) => {
      expect(response.status).toBe(302);
      expect(response.headers.get('set-cookie')).toContain('en');
    },
  },
  {
    name: 'site creation',
    path: () => '/?index',
    limit: LIMITS.siteFormBytes,
    valid: 'name=Nova&slug=nova',
    refusal: 'page',
    effects: count('sites'),
    reached: (response) => {
      expect(response.status).toBe(302);
    },
  },
  {
    name: 'AI key',
    path: () => '/ia/chave',
    limit: LIMITS.aiKeyFormBytes,
    valid: 'intent=remove',
    refusal: 'page',
    reached: (response) => {
      expect([response.status, where(response)]).toEqual([302, '/ia/chave']);
    },
  },
  {
    name: 'Asaas key',
    path: (id) => `/editar/${id}/asaas`,
    limit: LIMITS.asaasFormBytes,
    valid: 'intent=remove',
    refusal: 'page',
    reached: (response, id) => {
      expect([response.status, where(response)]).toEqual([302, `/editar/${id}/asaas`]);
    },
  },
  {
    name: 'team invitation',
    path: (id) => `/editar/${id}/equipe`,
    limit: LIMITS.teamFormBytes,
    valid: 'email=bia%40example.com&role=financeiro',
    refusal: 'page',
    effects: async () => [await count('invitation')(), outbox.length],
    reached: (response, id) => {
      expect([response.status, where(response)]).toEqual([302, `/editar/${id}/equipe`]);
      expect(outbox.at(-1)?.to).toBe('bia@example.com');
    },
  },
  {
    name: 'custom domain',
    path: (id) => `/editar/${id}/dominios`,
    limit: LIMITS.domainFormBytes,
    valid: 'intent=connect&hostname=www.loja.com.br',
    refusal: 'page',
    effects: count('domains'),
    reached: (response, id) => {
      expect([response.status, where(response)]).toEqual([302, `/editar/${id}/dominios`]);
    },
  },
  {
    name: 'admin plans action',
    path: (id) => `/admin/${id}/acao`,
    limit: LIMITS.panelFormBytes,
    valid: 'back=cobrancas',
    refusal: 'redirect',
    prepare: asaasAndPlans,
    reached: (response, id) => {
      expect(where(response)).toBe(`/admin/${id}/cobrancas?erro=${REFUSED}`);
    },
  },
  {
    ...moduleRoute('messages', 'mensagens'),
    prepare: contactPanel,
    reached: (response, id) => {
      expect(where(response)).toBe(`/admin/${id}/mensagens?erro=${REFUSED}&antes=${messageId(5)}`);
    },
  },
  moduleRoute('mailing', 'lista'),
  moduleRoute('testimonials', 'depoimentos'),
  moduleRoute('booking', 'agenda'),
];

function send(path: string, cookie: string, body: BodyInit, headers: Record<string, string> = {}) {
  const init: RequestInit & { duplex?: 'half' } = {
    method: 'POST',
    body,
    headers: {
      cookie,
      origin: ORIGIN,
      'content-type': FORM,
      'cf-connecting-ip': '203.0.113.9',
      ...headers,
    },
    ...(body instanceof ReadableStream ? { duplex: 'half' as const } : {}),
  };
  return worker.fetch(new Request(`${ORIGIN}${path}`, init));
}

function chunked(text: string, size = 1024) {
  const bytes = encoder.encode(text);
  let offset = 0;
  return new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        if (offset >= bytes.byteLength) {
          controller.close();
          return;
        }
        controller.enqueue(bytes.subarray(offset, offset + size));
        offset += size;
      },
    },
    { highWaterMark: 0 },
  );
}

async function expectRefused(route: Route, response: Response, id: string) {
  if (route.refusal === 'redirect') {
    expect(response.status).toBe(302);
    expect(where(response).startsWith(route.path(id).replace(/\/acao$/, ''))).toBe(true);
    expect(where(response)).toContain(`erro=${REFUSED}`);
    expect(where(response)).not.toContain('antes=');
    return;
  }
  expect([response.status, await codeOf(response)]).toEqual([413, REFUSED]);
}

async function open(route: Route) {
  const owner = await createOwnedSite();
  await get(`/editar/${owner.id}/equipe`, owner.cookie);
  await route.prepare?.(owner);
  const before = await route.effects?.();
  return { ...owner, before };
}

describe.each(ROUTES)('the form of $name', (route) => {
  const signedIn = (cookie: string) => (route.anonymous ? '' : cookie);

  it('is refused one byte over the limit and changes nothing', async () => {
    const { cookie, id, before } = await open(route);

    const response = await send(
      route.path(id),
      signedIn(cookie),
      padded(route.valid, route.limit + 1),
    );

    await expectRefused(route, response, id);
    expect(await route.effects?.()).toEqual(before);
  });

  it('counts bytes and not characters of multi-byte text', async () => {
    const { cookie, id, before } = await open(route);
    const body = `${padded(route.valid, route.limit - 1)}é`;

    expect(body).toHaveLength(route.limit);
    const response = await send(route.path(id), signedIn(cookie), body);

    await expectRefused(route, response, id);
    expect(await route.effects?.()).toEqual(before);
  });

  it('is refused when the body has no declared length', async () => {
    const { cookie, id, before } = await open(route);

    const response = await send(
      route.path(id),
      signedIn(cookie),
      chunked(padded(route.valid, route.limit * 4)),
    );

    await expectRefused(route, response, id);
    expect(await route.effects?.()).toEqual(before);
  });

  it('is refused when the declared length is smaller than the body', async () => {
    const { cookie, id, before } = await open(route);

    const response = await send(
      route.path(id),
      signedIn(cookie),
      padded(route.valid, route.limit * 4),
      { 'content-length': '10' },
    );

    await expectRefused(route, response, id);
    expect(await route.effects?.()).toEqual(before);
  });

  it.runIf(route.reached !== undefined)(
    'is read and handled when it has exactly the limit',
    async () => {
      const { cookie, id } = await open(route);

      const response = await send(
        route.path(id),
        signedIn(cookie),
        padded(route.valid, route.limit),
      );

      route.reached?.(response, id);
    },
  );
});

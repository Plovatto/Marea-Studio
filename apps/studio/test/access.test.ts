import { responseHeadersContext } from '@marea/worker-kit';
import { RouterContextProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getAuth } from '../app/auth/auth.server.ts';
import { guarded } from '../app/auth/guard.server.ts';
import {
  cookiesOf,
  count,
  get,
  ORIGIN,
  post,
  postBody,
  SESSION_COOKIE,
  signInByCode,
  withApp,
} from './setup.ts';
import { later } from './shared-kit.ts';

withApp();

const DAY = 24 * 60 * 60_000;

const clearingCookies = (response: Response) =>
  response.headers
    .getSetCookie()
    .filter(
      (value) =>
        value.startsWith(`${SESSION_COOKIE}=;`) &&
        /max-age=0/i.test(value) &&
        /;\s*secure/i.test(value) &&
        /;\s*path=\/(;|$)/i.test(value),
    );

function args(cookie: string) {
  const context = new RouterContextProvider();
  context.set(responseHeadersContext, new Headers());
  return { request: new Request(`${ORIGIN}/`, { headers: { cookie } }), context };
}

const sensitive = guarded('recent', () => 'done');

describe('access', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('declares the access of every route', async () => {
    const modules = import.meta.glob<Record<string, unknown>>('../app/routes/*');
    expect(Object.keys(modules).length).toBeGreaterThan(0);

    for (const [file, load] of Object.entries(modules)) {
      const routeModule = await load();
      const handlers = [routeModule.loader, routeModule.action].filter(Boolean);
      expect(handlers.length, file).toBeGreaterThan(0);
      for (const handler of handlers) expect(handler, file).toHaveProperty('access');
    }
  });

  it.each([
    ['authenticated', guarded('authenticated', () => 'done')],
    ['recent', guarded('recent', () => 'done')],
  ] as const)('marks the %s answer as private and not stored', async (_name, handler) => {
    const cookie = await signInByCode();
    const call = args(cookie);

    await handler(call);

    expect(call.context.get(responseHeadersContext).get('cache-control')).toBe('private, no-store');
  });

  it('marks a redirect to sign-in as not stored', async () => {
    const call = args('');

    await guarded('authenticated', () => 'done')(call).catch(() => undefined);

    expect(call.context.get(responseHeadersContext).get('cache-control')).toBe('private, no-store');
  });

  it('leaves the public answer cache policy to its handler', async () => {
    const call = args('');

    await guarded('public', () => 'done')(call);

    expect(call.context.get(responseHeadersContext).has('cache-control')).toBe(false);
  });

  it.each(['/', '/editar/abc'])(
    'sends no-store on the panel page %s when signed in',
    async (path) => {
      const cookie = await signInByCode();

      expect((await get(path, cookie)).headers.get('cache-control')).toBe('private, no-store');
    },
  );

  it.each(['/editar/abc.data', '/admin/abc/lista/baixar'])(
    'sends no-store on the data or resource request %s',
    async (path) => {
      const cookie = await signInByCode();

      expect((await get(path, cookie)).headers.get('cache-control')).toContain('no-store');
    },
  );

  it('marks the cross-origin refusal as not stored', async () => {
    const cookie = await signInByCode();
    const call = args(cookie);
    const request = new Request(`${ORIGIN}/`, {
      method: 'POST',
      headers: { cookie, origin: 'https://evil.test' },
    });

    const failure = await guarded(
      'authenticated',
      () => 'done',
    )({ ...call, request }).catch((error: unknown) => error);

    expect((failure as Response).status).toBe(403);
    expect(call.context.get(responseHeadersContext).get('cache-control')).toBe('private, no-store');
  });

  it('sends a visitor without session to the sign-in page', async () => {
    const response = await get('/');

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('/entrar');
  });

  it.each(['/', '/editar/abc'])(
    'sends a visitor without session to the sign-in page with a full page load (%s)',
    async (path) => {
      const response = await get(path);

      expect(response.headers.get('x-remix-reload-document')).toBe('true');
    },
  );

  it('reloads the page on a sensitive action that needs a fresh sign-in', async () => {
    const cookie = await signInByCode();
    later(15 * 60_000 + 1000);
    const failure = await sensitive(args(cookie)).catch((error: unknown) => error);

    expect((failure as Response).headers.get('x-remix-reload-document')).toBe('true');
  });

  it('sends a signed-in visitor away from the sign-in page unless confirming', async () => {
    const cookie = await signInByCode();

    expect((await get('/entrar', cookie)).headers.get('location')).toBe('/');
    expect((await get('/entrar?reauth=1', cookie)).status).toBe(200);
  });

  it('asks for a new sign-in on a sensitive action after 15 minutes', async () => {
    const cookie = await signInByCode();

    await expect(sensitive(args(cookie))).resolves.toBe('done');

    later(15 * 60_000 + 1000);
    const failure = await sensitive(args(cookie)).catch((error: unknown) => error);
    expect((failure as Response).headers.get('location')).toBe('/entrar?reauth=1');
  });

  it('tells the visitor why a sign-in is asked again, only for a fresh sign-in request', async () => {
    const notice = 'Confirm it is you. Nothing was changed';

    expect(await (await get('/entrar?reauth=1', '', 'en')).text()).toContain(notice);
    expect(await (await get('/entrar', '', 'en')).text()).not.toContain(notice);
    expect(await (await get('/entrar?reauth=email', '', 'en')).text()).not.toContain(notice);
  });

  it.each([
    '/editar/01890000-0000-7000-8000-000000000001/dominios',
    '//evil.test/editar/01890000-0000-7000-8000-000000000001/equipe',
    '/admin/01890000-0000-7000-8000-000000000001/acao',
  ])('ignores a remembered return path that is not allowed (%s)', async (path) => {
    const cookie = await signInByCode();

    const response = await get('/', `${cookie}; __Host-marea.next=${path}`);

    expect(response.status).toBe(200);
    expect(response.headers.get('location')).toBeNull();
  });

  it('renews the session cookie after a day of use', async () => {
    const cookie = await signInByCode();
    expect(cookiesOf(await get('/', cookie))).toBe('');

    later(DAY + 1000);

    expect(cookiesOf(await get('/', cookie))).toContain(`${SESSION_COOKIE}=`);
  });

  it('ends the session after 30 days without use', async () => {
    const cookie = await signInByCode();
    later(30 * DAY + 1000);

    expect((await get('/', cookie)).headers.get('location')).toBe('/entrar');
  });

  it('signs out only the current device', async () => {
    const first = await signInByCode();
    later(61_000);
    const second = await signInByCode();

    await post('/sair', {}, { cookie: first });

    expect((await get('/', first)).status).toBe(302);
    expect((await get('/', second)).status).toBe(200);
    expect(await count('session')).toBe(1);
  });

  it('signs out of every device and clears the cookie', async () => {
    const first = await signInByCode();
    later(61_000);
    const second = await signInByCode();

    const response = await post('/sair/todos', {}, { cookie: first });

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('/entrar');
    expect(clearingCookies(response)).toHaveLength(1);
    expect((await get('/', first)).status).toBe(302);
    expect((await get('/', second)).status).toBe(302);
    expect(await count('session')).toBe(0);
  });

  it('answers a JSON sign out of every device with 200 and the clearing cookie', async () => {
    const cookie = await signInByCode();

    const response = await postBody('/sair/todos', cookie, '{}');

    expect(response.status).toBe(200);
    expect(response.headers.get('location')).toBeNull();
    expect(await response.json()).toEqual({ status: 'revoked' });
    expect(clearingCookies(response)).toHaveLength(1);
    expect(await count('session')).toBe(0);
  });

  it('keeps redirecting a JSON sign out of every device without a session', async () => {
    const response = await postBody('/sair/todos', '', '{}');

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('/entrar');
  });

  it('sends only the clearing cookie when the session was due for renewal', async () => {
    const cookie = await signInByCode();
    later(DAY + 1000);

    const response = await post('/sair/todos', {}, { cookie });

    const sessionCookies = response.headers
      .getSetCookie()
      .filter((value) => value.startsWith(`${SESSION_COOKIE}=`));
    expect(sessionCookies).toHaveLength(1);
    expect(clearingCookies(response)).toHaveLength(1);
    expect(await count('session')).toBe(0);
  });

  it('has no further effect when repeated with the same cookie', async () => {
    const cookie = await signInByCode();

    await post('/sair/todos', {}, { cookie });
    const second = await post('/sair/todos', {}, { cookie });

    expect(second.headers.get('location')).toBe('/entrar');
    expect(await count('session')).toBe(0);
  });

  it.each([
    [
      'answers with an error status',
      () => Promise.resolve(new Response(null, { status: 500 })),
      '500',
    ],
    ['throws', () => Promise.reject(new Error('down')), 'Error'],
  ])(
    'keeps the sessions and answers 500 when the revocation %s',
    async (_name, outcome, expected) => {
      const cookie = await signInByCode();
      vi.spyOn(getAuth().api, 'revokeSessions').mockImplementation(outcome as never);
      const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);

      const response = await post('/sair/todos', {}, { cookie });

      expect(response.status).toBe(500);
      expect(response.headers.get('location')).toBeNull();
      expect(await response.json()).toEqual({ error: 'error.unexpected' });
      expect(log).toHaveBeenCalledExactlyOnceWith(
        'sign out of all devices failed',
        expected,
        expect.stringMatching(/^[\w-]+$/),
      );
      expect(await count('session')).toBe(1);
    },
  );

  it('keeps the sessions of other users when signing out of every device', async () => {
    const mine = await signInByCode('me@example.com');
    later(61_000);
    const theirs = await signInByCode('them@example.com');

    await post('/sair/todos', {}, { cookie: mine });

    expect((await get('/', theirs)).status).toBe(200);
    expect(await count('session')).toBe(1);
  });

  it('refuses to sign out of every device without a session', async () => {
    await signInByCode('them@example.com');

    const response = await post('/sair/todos', {});

    expect(response.headers.get('location')).toBe('/entrar');
    expect(await count('session')).toBe(1);
  });

  it('rejects a sign out of every device from another origin', async () => {
    const cookie = await signInByCode();

    const response = await post('/sair/todos', {}, { cookie, origin: 'https://evil.test' });

    expect(response.status).toBe(403);
    expect(await count('session')).toBe(1);
  });

  it('rejects a post from another origin', async () => {
    const cookie = await signInByCode();

    const response = await post('/sair', {}, { cookie, origin: 'https://evil.test' });

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(await count('session')).toBe(1);
  });

  it.each(['/', '/entrar', '/_health', '/missing'])('sends a CSP on %s', async (path) => {
    const response = await get(path);

    expect(response.headers.get('content-security-policy')).toContain("default-src 'none'");
  });

  it('gives every inline script the nonce of the policy', async () => {
    const response = await get('/entrar');
    const nonce = /'nonce-(\w+)'/.exec(response.headers.get('content-security-policy') ?? '')?.[1];
    const scripts = (await response.text()).match(/<script(?![^>]*\ssrc=)[^>]*>/g) ?? [];

    expect(scripts.length).toBeGreaterThan(0);
    for (const script of scripts) expect(script).toContain(`nonce="${nonce ?? ''}"`);
  });
});

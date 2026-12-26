import { createTranslator, studio } from '@marea/i18n';
import { describe, expect, it, vi } from 'vitest';
import { cookiesOf, DB, get, lastCode, outbox, post, withApp, withCode } from './setup.ts';

withApp();

const t = createTranslator(studio);

const COOKIE = '__Host-marea.locale';
const cookieFor = (locale: string) => `${COOKIE}=${locale}`;

const localeCookie = (response: Response) =>
  response.headers.getSetCookie().find((value) => value.startsWith(`${COOKIE}=`));

const langOf = async (response: Response) =>
  /<html lang="([\w-]+)"/.exec(await response.text())?.[1];

const saved = () =>
  DB.prepare('select locale, locale_source as source from user').first<{
    locale: string | null;
    source: string | null;
  }>();

const store = (locale: string, source: string) =>
  DB.prepare('update user set locale = ?, locale_source = ?').bind(locale, source).run();

const choose = (locale: string, options = {}) => post('/idioma', { locale }, options);

async function signIn(cookie = '', language = '') {
  await post(
    '/entrar',
    { intent: 'send', email: 'ana@example.com', 'cf-turnstile-response': 'token' },
    { cookie, language },
  );
  const response = await post(
    '/entrar',
    { intent: 'verify', email: 'ana@example.com', code: lastCode() },
    { cookie, language },
  );
  await DB.prepare('delete from auth_limits').run();
  return response;
}

async function googleSignIn(cookie = '', language = '') {
  const start = await post('/entrar', { intent: 'google' });
  const state = new URL(start.headers.get('location') ?? '').searchParams.get('state') ?? '';
  return get(
    `/api/auth/callback/google?code=code&state=${state}`,
    [cookiesOf(start), cookie].filter(Boolean).join('; '),
    language,
  );
}

describe('detected language', () => {
  it('follows the browser without writing a cookie', async () => {
    const response = await get('/entrar', '', 'fr-CA');

    expect(localeCookie(response)).toBeUndefined();
    expect(await langOf(response)).toBe('fr');
  });

  it('ignores a cookie outside the closed list', async () => {
    expect(await langOf(await get('/entrar', cookieFor('xx'), 'de'))).toBe('de');
  });
});

describe('language selector', () => {
  it('keeps a signed out choice in a cookie for 24 hours', async () => {
    const response = await choose('ja');

    expect(response.status).toBe(302);
    expect(localeCookie(response)).toBe(
      `${cookieFor('ja')}; Max-Age=86400; Path=/; HttpOnly; Secure; SameSite=Lax`,
    );
    expect(await langOf(await get('/entrar', cookieFor('ja'), 'de'))).toBe('ja');
  });

  it.each([[{ locale: 'sv' }], [{ locale: '' }], [{}], [{ locale: 'fr', user: 'another' }]])(
    'rejects %o',
    async (fields) => {
      const response = await post('/idioma', fields);

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: 'request.invalid' });
      expect(localeCookie(response)).toBeUndefined();
    },
  );

  it('refuses another origin', async () => {
    expect((await choose('fr', { origin: 'https://evil.test' })).status).toBe(403);
  });

  it('saves the choice of a signed in user and drops the cookie', async () => {
    const cookie = cookiesOf(await signIn());

    const response = await choose('ko', { cookie });

    expect(await saved()).toEqual({ locale: 'ko', source: 'chosen' });
    expect(localeCookie(response)).toContain('Max-Age=0');
    expect(await langOf(await get('/', cookie, 'de'))).toBe('ko');
  });

  it('has the same effect when repeated', async () => {
    const cookie = cookiesOf(await signIn());

    await choose('it', { cookie });
    await choose('it', { cookie });

    expect(await saved()).toEqual({ locale: 'it', source: 'chosen' });
  });

  it('changes only the user who asked', async () => {
    const ana = cookiesOf(await signIn());
    await DB.prepare(
      "insert into user (id, name, email, created_at, updated_at) values ('other', '', 'bia@example.com', 0, 0)",
    ).run();

    await choose('pl', { cookie: ana });

    const other = await DB.prepare("select locale from user where id = 'other'").first();
    expect(other).toEqual({ locale: null });
  });
});

describe('language at sign in', () => {
  it('saves the detected language on the first sign in', async () => {
    await signIn('', 'nl');

    expect(await saved()).toEqual({ locale: 'nl', source: 'detected' });
  });

  it('keeps a detected language following the browser', async () => {
    await signIn('', 'nl');
    await signIn('', 'tr');

    expect(await saved()).toEqual({ locale: 'tr', source: 'detected' });
  });

  it('never changes a chosen language by detection', async () => {
    await signIn();
    await store('de', 'chosen');

    await signIn('', 'fr');

    expect(await saved()).toEqual({ locale: 'de', source: 'chosen' });
  });

  it.each([
    ['e-mail code', signIn],
    ['Google', googleSignIn],
  ])('saves the signed out choice over a chosen one with %s', async (_name, enter) => {
    await enter();
    await store('de', 'chosen');

    const response = await enter(cookieFor('fr'), 'es');

    expect(await saved()).toEqual({ locale: 'fr', source: 'chosen' });
    expect(localeCookie(response)).toContain('Max-Age=0');
  });

  it('saves a choice made before the first sign in as chosen', async () => {
    await signIn(cookieFor('ja'), 'en');

    expect(await saved()).toEqual({ locale: 'ja', source: 'chosen' });
  });
});

describe('translated screens', () => {
  const page = async (path: string, cookie: string) => (await get(path, cookie)).text();

  it('shows the sign in page in the locale of the visitor', async () => {
    const html = await page('/entrar', cookieFor('de'));

    for (const key of ['signInTitle', 'emailLabel', 'sendCode', 'google'] as const)
      expect(html).toContain(t('de', key));
  });

  it('shows the code step in the locale of the visitor', async () => {
    const response = await post(
      '/entrar',
      { intent: 'send', email: 'ana@example.com', 'cf-turnstile-response': 'token' },
      { cookie: cookieFor('de') },
    );
    const html = await response.text();

    expect(html).toContain(t('de', 'codeSent', { email: 'ana@example.com' }));
    for (const key of ['codeLabel', 'confirmCode', 'changeEmail'] as const)
      expect(html).toContain(t('de', key));
  });

  it('shows the home page in the saved locale', async () => {
    const cookie = cookiesOf(await signIn());
    await store('de', 'chosen');

    const html = await page('/', cookie);

    expect(html).toContain(t('de', 'signedInAs', { email: 'ana@example.com' }));
    expect(html).toContain(t('de', 'signOut'));
  });
});

describe('language of the code e-mail', () => {
  const subject = () => outbox.at(-1)?.subject;
  const ask = (cookie = '', language = '') =>
    post(
      '/entrar',
      { intent: 'send', email: 'ana@example.com', 'cf-turnstile-response': 'token' },
      { cookie, language },
    );

  it('uses the choice or the browser of a visitor without account', async () => {
    await ask(cookieFor('fr'), 'de');
    expect(subject()).toBe('Votre code de connexion Marea Studio');
  });

  it('uses the language saved in the account', async () => {
    await withCode(await ask().then(lastCode));
    await DB.prepare('delete from auth_limits').run();
    await store('de', 'chosen');

    await ask(cookieFor('fr'), 'es');

    expect(subject()).toBe('Ihr Anmeldecode für Marea Studio');
  });
});

describe('database', () => {
  it.each([
    ['xx', 'chosen'],
    ['fr', 'guessed'],
    ['fr', null],
    [null, 'chosen'],
  ])('rejects locale %s with source %s', async (locale, source) => {
    await signIn();

    await expect(
      DB.prepare('update user set locale = ?, locale_source = ?').bind(locale, source).run(),
    ).rejects.toThrow(/CHECK/);
  });
});

describe('errors', () => {
  const askWrongEmail = (cookie: string) =>
    post('/entrar', { intent: 'send', email: 'nope' }, { cookie });

  it('shows the code translated to the locale of the visitor', async () => {
    const html = await (await askWrongEmail(cookieFor('en'))).text();

    expect(html).toContain('data-error="email.invalid"');
    expect(html).toContain('Enter a valid e-mail.');
  });

  it('turns a failure of an outside service into a generic code', async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error('secret upstream detail'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const response = await post(
      '/entrar',
      { intent: 'send', email: 'ana@example.com', 'cf-turnstile-response': 'token' },
      { cookie: cookieFor('en') },
    );
    const html = await response.text();

    expect(response.status).toBe(500);
    expect(html).toContain('data-error="error.unexpected"');
    expect(html).not.toContain('secret upstream detail');
  });
});

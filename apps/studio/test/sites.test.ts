import { createTranslator, studio, templates, translateError } from '@marea/i18n';
import { LANGUAGES, LIMITS } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { defaultSite } from '../app/sites/default-site.ts';
import { DB, errorOf, get, post, signInByCode, withApp } from './setup.ts';

withApp();

const t = createTranslator(studio);

const create = (cookie: string, slug: string, name = 'Loja', options = {}) =>
  post('/?index', { name, slug }, { cookie, ...options });

const home = async (cookie: string) => (await get('/', cookie)).text();

const available = async (cookie: string, slug: string) =>
  (await get(`/endereco.data?slug=${encodeURIComponent(slug)}`, cookie)).text();

const total = async () =>
  (await DB.prepare('select count(*) as total from sites').first<{ total: number }>())?.total;

const draft = async () =>
  JSON.parse(
    (await DB.prepare('select json from site_drafts').first<{ json: string }>())?.json ?? '{}',
  ) as ReturnType<typeof defaultSite>;

const release = (slug: string, releasedAt: number) =>
  DB.batch([
    DB.prepare("update sites set slug = 'renamed' where slug = ?").bind(slug),
    DB.prepare("update site_slugs set kind = 'previous', released_at = ? where slug = ?").bind(
      releasedAt,
      slug,
    ),
  ]);

describe('default site', () => {
  it.each(LANGUAGES)('is valid in %s with the six sections', (locale) => {
    const site = defaultSite('Loja', locale);

    expect(site.sections.map((section) => section.type)).toEqual([
      'hero',
      'benefits',
      'how_it_works',
      'pricing',
      'faq',
      'cta',
    ]);
    expect(site.i18n).toMatchObject({ main: locale, enabled: [locale] });
    expect(site.sections[0]?.content).toMatchObject({
      title: createTranslator(templates)(locale, 'heroTitle'),
    });
  });

  it('keeps the longest name in the title and shortens the brand', () => {
    const name = '🌊'.repeat(LIMITS.siteName);
    const site = defaultSite(name, 'pt-BR');

    expect(site.meta.title).toBe(name);
    expect(site.nav.brand).toBe('🌊'.repeat(LIMITS.brand));
  });
});

describe('site list', () => {
  it('starts empty', async () => {
    const html = await home(await signInByCode());

    expect(html).toContain(t('en', 'noSites'));
  });

  it('creates a site with texts in the language of the owner', async () => {
    const cookie = await signInByCode();
    await DB.prepare("update user set locale = 'de', locale_source = 'chosen'").run();

    const response = await create(cookie, 'minha-loja', ' Ateliê 🌊 ');

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('/');
    const html = await home(cookie);
    expect(html).toContain('Ateliê 🌊');
    expect(html).toContain('minha-loja.plovatto.dev');
    expect(html).toContain(t('de', 'statusDraft'));
    expect((await draft()).i18n.main).toBe('de');
  });

  it('shows only the sites of the owner', async () => {
    await create(await signInByCode(), 'loja-ana');

    const html = await home(await signInByCode('bia@example.com'));

    expect(html).not.toContain('loja-ana');
  });

  it.each([
    ['name.invalid', 'loja', '   '],
    ['name.invalid', 'loja', 'a'.repeat(LIMITS.siteName + 1)],
    ['slug.invalid', 'ab', 'Loja'],
    ['slug.invalid', 'a'.repeat(LIMITS.slugMax + 1), 'Loja'],
    ['slug.invalid', 'Loja', 'Loja'],
    ['slug.invalid', '-loja', 'Loja'],
    ['slug.invalid', 'loja-', 'Loja'],
    ['slug.invalid', 'lo--ja', 'Loja'],
    ['slug.invalid', 'loja nova', 'Loja'],
    ['slug.reserved', 'admin', 'Loja'],
  ])('answers %s for %j named %j and writes nothing', async (code, slug, name) => {
    const response = await create(await signInByCode(), slug, name);

    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe(code);
    expect(await total()).toBe(0);
  });

  it('keeps the name.invalid answer and the typed text for the longest name the form accepts', async () => {
    const name = 'é'.repeat(LIMITS.siteFormField);

    const response = await create(await signInByCode(), 'loja', name);

    expect(response.status).toBe(400);
    expect(await errorOf(response.clone())).toBe('name.invalid');
    expect(await response.text()).toContain(name);
    expect(await total()).toBe(0);
  });

  it('refuses a name past what the form accepts with request.invalid', async () => {
    const response = await create(
      await signInByCode(),
      'loja',
      'a'.repeat(LIMITS.siteFormField + 1),
    );

    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe('request.invalid');
    expect(await total()).toBe(0);
  });

  it('refuses unknown fields', async () => {
    const response = await post(
      '/?index',
      { name: 'Loja', slug: 'loja', status: 'published' },
      { cookie: await signInByCode() },
    );

    expect(await errorOf(response)).toBe('request.invalid');
    expect(await total()).toBe(0);
  });

  it('refuses a slug of another site, also when sent twice', async () => {
    const cookie = await signInByCode();
    await create(cookie, 'loja');

    const response = await create(cookie, 'loja');

    expect(response.status).toBe(409);
    expect(await errorOf(response)).toBe('slug.taken');
    expect(await total()).toBe(1);
  });

  it('keeps the button and explains the limit of three sites', async () => {
    const cookie = await signInByCode();
    for (const slug of ['um-site', 'dois-site', 'tres-site']) await create(cookie, slug);

    const response = await create(cookie, 'quatro-site');
    const html = await response.text();

    expect(response.status).toBe(409);
    expect(html).toContain('data-error="site.limit_reached"');
    expect(html).toContain(translateError('en', 'site.limit_reached', { max: 3 }));
    expect(html).toContain(t('en', 'createSite'));
    expect(await total()).toBe(3);
  });

  it('refuses another origin and a visitor', async () => {
    const cookie = await signInByCode();

    expect((await create(cookie, 'loja', 'Loja', { origin: 'https://evil.test' })).status).toBe(
      400,
    );
    expect((await create('', 'loja')).status).toBe(302);
    expect(await total()).toBe(0);
  });
});

describe('address availability', () => {
  it('accepts a free address', async () => {
    expect(await available(await signInByCode(), 'loja')).not.toMatch(/slug\./);
  });

  it.each([
    ['slug.invalid', 'ab'],
    ['slug.invalid', ''],
    ['slug.reserved', 'www'],
  ])('answers %s for %j', async (code, slug) => {
    expect(await available(await signInByCode(), slug)).toContain(code);
  });

  it('holds a released address until the 30 days end', async () => {
    const cookie = await signInByCode();
    await create(cookie, 'antigo');
    const other = await signInByCode('bia@example.com');

    await release('antigo', Date.now() + 60_000);
    expect(await available(other, 'antigo')).toContain('slug.taken');
    expect(await errorOf(await create(other, 'antigo'))).toBe('slug.taken');

    await release('antigo', Date.now() - 1);
    expect(await available(other, 'antigo')).not.toMatch(/slug\./);
    expect((await create(other, 'antigo')).status).toBe(302);
  });

  it('is closed to visitors', async () => {
    expect(await available('', 'loja')).toContain('/entrar');
  });
});

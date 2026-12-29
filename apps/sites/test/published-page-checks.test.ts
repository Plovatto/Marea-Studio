import { env } from 'cloudflare:workers';
import { LIMITS, siteSchema } from '@marea/schema';
import { assertCpuBudget, warmUpWorker } from '@marea/worker-kit/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import example from '../../../packages/schema/examples/basic-site.json';
import { readPublishedText } from '../app/page/published-site.ts';
import worker from '../workers/app.ts';
import { largeSite } from './large-site.ts';
import { expectShortDigests, stillStorage } from './storage-kit.ts';

const { BUCKET, SITE_HOSTS } = env as unknown as { BUCKET: R2Bucket; SITE_HOSTS: KVNamespace };

afterEach(() => {
  vi.restoreAllMocks();
});

warmUpWorker(worker);

const ENGLISH = { 'accept-language': 'en' };
const FRIENDLY = 'The site could not be opened';
const SECRET = 'Secret next month prices';
const ETAG = /^"[0-9a-f]{64}"$/;

const request = (url: string, headers: Record<string, string> = {}, method = 'GET') =>
  worker.fetch(new Request(url, { headers, method }));

const visit = (slug: string, headers: Record<string, string> = {}, method = 'GET') =>
  request(`https://${slug}.plovatto.dev/`, headers, method);

const forget = (slug: string, path = '/') =>
  caches.default.delete(`https://${slug}.plovatto.dev${path}`);

async function publish(slug: string, json: string | object = example, metadata?: object) {
  await SITE_HOSTS.put(`host:${slug}.plovatto.dev`, `id-${slug}`);
  await BUCKET.put(
    `sites/id-${slug}/published.json`,
    typeof json === 'string' ? json : JSON.stringify(json),
    metadata ? { customMetadata: metadata as Record<string, string> } : undefined,
  );
}

const etagOf = async (slug: string) => (await visit(slug)).headers.get('etag') ?? '';

async function expectFriendlyError(response: Response) {
  const html = await response.text();

  expect(response.status).toBe(500);
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(response.headers.get('etag')).toBeNull();
  expect(html).toContain(FRIENDLY);
  expect(html).toContain('class="page-message"');
  expect(html).not.toContain('id="site-data"');
  expect(html).not.toContain('id="root"');
}

describe('etag of a published page', () => {
  it('is a strong tag that stays the same while nothing changes', async () => {
    await publish('selo1');
    const first = await etagOf('selo1');
    await forget('selo1');

    expect(first).toMatch(ETAG);
    expect(await etagOf('selo1')).toBe(first);
  });

  it.each([
    ['the same tag', (etag: string) => etag],
    ['a weak copy of it', (etag: string) => `W/${etag}`],
    ['a list that holds it', (etag: string) => `"other", W/"more", ${etag}`],
    ['a star', () => '*'],
  ])('answers 304 with no body for %s', async (_name, header) => {
    await publish('selo2');
    const etag = await etagOf('selo2');

    const response = await visit('selo2', { 'if-none-match': header(etag) });

    expect(response.status).toBe(304);
    expect(await response.text()).toBe('');
    expect(response.headers.get('etag')).toBe(etag);
    expect(response.headers.get('cache-control')).toBe('public, max-age=30');
  });

  it.each(['"other"', 'W/"other"', '', '"a", "b"'])('answers 200 to %j', async (header) => {
    await publish('selo3');

    const response = await visit('selo3', { 'if-none-match': header });

    expect(response.status).toBe(200);
    expect(await response.text()).toContain('id="site-data"');
  });

  it('answers HEAD with 304 for a matching tag and with no body for a new one', async () => {
    await publish('selo4');
    const etag = await etagOf('selo4');

    const same = await visit('selo4', { 'if-none-match': etag }, 'HEAD');
    const fresh = await visit('selo4', {}, 'HEAD');

    expect(same.status).toBe(304);
    expect(fresh.status).toBe(200);
    expect(await fresh.text()).toBe('');
  });

  it('changes after a republication, and the old tag no longer matches', async () => {
    await publish('selo5');
    const before = await etagOf('selo5');
    await publish('selo5', { ...example, meta: { ...example.meta, title: 'Another title' } });
    await forget('selo5');

    const response = await visit('selo5', { 'if-none-match': before });

    expect(response.status).toBe(200);
    expect(response.headers.get('etag')).toMatch(ETAG);
    expect(response.headers.get('etag')).not.toBe(before);
  });

  it('changes when only the language metadata of the stored page changes', async () => {
    const first = { main: 'pt-BR', public: 'en', switcher: 'top', offline: '' };
    await publish('selo6', example, first);
    const before = await etagOf('selo6');
    await publish('selo6', example, { ...first, public: 'en,es' });
    await forget('selo6');

    expect(await etagOf('selo6')).not.toBe(before);
  });

  it('differs between two addresses that hold the same page', async () => {
    await publish('selo7');
    await publish('selo8');

    expect(await etagOf('selo7')).not.toBe(await etagOf('selo8'));
  });

  it('never hands out the stored etag or a hash of the stored page', async () => {
    await publish('selo9');
    const stored = await BUCKET.head('sites/id-selo9/published.json');

    const etag = await etagOf('selo9');

    expect(stored?.etag).toBeTruthy();
    expect(etag).not.toContain(stored?.etag ?? '');
  });

  it.each([
    ['an unknown host', () => request('https://nada.plovatto.dev/', { 'if-none-match': '*' })],
    ['an old address', () => request('https://velha.plovatto.dev/', { 'if-none-match': '*' })],
    [
      'the admin shortcut',
      () => request('https://selo10.plovatto.dev/admin', { 'if-none-match': '*' }),
    ],
  ])('never answers 304 for %s', async (_name, call) => {
    await publish('selo10');
    await SITE_HOSTS.put('host:velha.plovatto.dev', 'redirect:id-selo10:selo10');

    const response = await call();

    expect([302, 404]).toContain(response.status);
  });

  it('keeps hidden content out of the cached copy and of the answer', async () => {
    const hidden = {
      ...example,
      sections: example.sections.map((section) =>
        section.id === 'faq0000001'
          ? { ...section, hidden: true, content: { ...section.content, title: SECRET } }
          : section,
      ),
    };
    await publish('selo11', hidden);

    const response = await visit('selo11');
    const cached = await caches.default.match('https://selo11.plovatto.dev/');

    expect(await response.text()).not.toContain(SECRET);
    expect(await cached?.text()).not.toContain(SECRET);
    expect(await (await BUCKET.get('sites/id-selo11/published.json'))?.text()).toContain(SECRET);
  });
});

const LANGUAGES = { public: 'es', main: 'pt-BR', switcher: 'top', offline: '' };

const spanish = (changes: object = {}) => ({
  ...example,
  i18n: { ...example.i18n, main: 'es', enabled: ['es'], overrides: {} },
  apps: {},
  ...changes,
});

async function publishLanguage(slug: string, page: string | object) {
  await publish(slug, example, LANGUAGES);
  await BUCKET.put(
    `sites/id-${slug}/published/es.json`,
    typeof page === 'string' ? page : JSON.stringify(page),
  );
}

const visitSpanish = (slug: string, headers: Record<string, string> = {}, method = 'GET') =>
  request(`https://${slug}.plovatto.dev/es/`, headers, method);

const inFirstSection = (change: (section: Record<string, unknown>) => Record<string, unknown>) => ({
  sections: example.sections.map((section, index) => (index === 0 ? change(section) : section)),
});

const NESTED_BREAKS: readonly (readonly [string, object])[] = [
  ['a field inside a section', inFirstSection((section) => ({ ...section, secret: 'x' }))],
  [
    'a field inside the content of a section',
    inFirstSection((section) => ({
      ...section,
      content: { ...(section.content as object), secret: 'x' },
    })),
  ],
  ['a section without content', inFirstSection((section) => ({ ...section, content: undefined }))],
  ['a section without items', inFirstSection((section) => ({ ...section, items: undefined }))],
  [
    'a section of a type that does not exist',
    inFirstSection((section) => ({ ...section, type: 'secret_block' })),
  ],
  ['a section that is not an object', { sections: ['x'] }],
  ['an empty nav', { nav: {} }],
  ['a field inside the nav', { nav: { ...example.nav, secret: 'x' } }],
  ['a field inside the theme', { theme: { ...example.theme, secret: 'x' } }],
  ['a field inside the i18n', { i18n: { ...example.i18n, secret: 'x' } }],
  ['a field inside the custom styles', { customStyles: { ...example.customStyles, secret: 'x' } }],
  ['an empty custom styles', { customStyles: {} }],
];

describe('etag of a language page', () => {
  it('follows the stored language page and answers 304 to the same tag', async () => {
    await publishLanguage('idioma1', spanish());
    const first = await visitSpanish('idioma1');
    const etag = first.headers.get('etag') ?? '';

    const same = await visitSpanish('idioma1', { 'if-none-match': `W/${etag}` });
    await publishLanguage('idioma1', spanish({ meta: { title: 'Otro', description: 'Otro' } }));
    await forget('idioma1', '/es/');
    const changed = await visitSpanish('idioma1', { 'if-none-match': etag });

    expect(etag).toMatch(ETAG);
    expect(same.status).toBe(304);
    expect(changed.status).toBe(200);
    expect(changed.headers.get('etag')).not.toBe(etag);
  });
});

describe('a main page that cannot be trusted', () => {
  const validJson = JSON.stringify(example);

  it.each([
    ['cut in the middle', validJson.slice(0, validJson.length >> 1)],
    ['not JSON at all', 'not json'],
    ['empty', ''],
    ['a list', '[]'],
    ['null', 'null'],
    ['a number', '7'],
  ])('answers a friendly error for a stored page that is %s', async (_name, json) => {
    await publish('quebrado1', json);

    await expectFriendlyError(await visit('quebrado1', ENGLISH));
  });

  it.each([
    ['no version', (page: Record<string, unknown>) => ({ ...page, schemaVersion: undefined })],
    ['version 0', (page: Record<string, unknown>) => ({ ...page, schemaVersion: 0 })],
    ['a text version', (page: Record<string, unknown>) => ({ ...page, schemaVersion: '6' })],
    ['a fractional version', (page: Record<string, unknown>) => ({ ...page, schemaVersion: 5.5 })],
  ])('answers a friendly error for %s', async (_name, change) => {
    await publish('versao1', change(example));

    await expectFriendlyError(await visit('versao1', ENGLISH));
  });

  it.each([
    [
      'a field next to the known ones',
      (page: object) => ({ ...page, owner: 'someone@example.com' }),
    ],
    [
      'a field inside the meta',
      (page: { meta: object }) => ({ ...page, meta: { ...page.meta, secret: 'x' } }),
    ],
    [
      'a language outside the closed set',
      (page: { i18n: object }) => ({ ...page, i18n: { ...page.i18n, main: 'xx' } }),
    ],
    [
      'a theme color that is not hex',
      (page: { theme: object }) => ({ ...page, theme: { ...page.theme, accent: 'red' } }),
    ],
    ['sections that are not a list', (page: object) => ({ ...page, sections: 'x' })],
    ['a missing meta', (page: Record<string, unknown>) => ({ ...page, meta: undefined })],
    ['a missing nav', (page: Record<string, unknown>) => ({ ...page, nav: undefined })],
    ['a missing apps', (page: Record<string, unknown>) => ({ ...page, apps: undefined })],
  ])('answers a friendly error for %s, with nothing of the page', async (_name, change) => {
    const broken = change(structuredClone(example));
    await publish('campo1', broken);

    const response = await visit('campo1', ENGLISH);

    await expectFriendlyError(response);
    expect(await caches.default.match('https://campo1.plovatto.dev/')).toBeUndefined();
  });

  it.each(NESTED_BREAKS)(
    'answers a friendly error for %s, with nothing of the page',
    async (_name, changes) => {
      await publish('aninhado1', { ...structuredClone(example), ...changes });

      await expectFriendlyError(await visit('aninhado1', ENGLISH));
      expect(await caches.default.match('https://aninhado1.plovatto.dev/')).toBeUndefined();
    },
  );

  it('refuses a valid page padded past the site limit before parsing it', async () => {
    const padded = `${JSON.stringify(example)}${' '.repeat(LIMITS.siteBytes)}`;
    await publish('grande1', padded);
    const parse = vi.spyOn(JSON, 'parse');

    await expectFriendlyError(await visit('grande1', ENGLISH));

    expect(parse.mock.calls.filter(([argument]) => argument === padded)).toHaveLength(0);
  });

  it('does not read the text of a stored page over the site limit', async () => {
    const text = vi.fn(() => Promise.resolve('{}'));

    expect(() => readPublishedText({ size: LIMITS.siteBytes + 1, text })).toThrow();
    expect(text).not.toHaveBeenCalled();
    expect(await readPublishedText({ size: LIMITS.siteBytes, text })).toBe('{}');
  });

  it('keeps a page published as an older version going through the full check', async () => {
    await publish('antigo1', { ...example, schemaVersion: 1, owner: 'someone@example.com' });

    await expectFriendlyError(await visit('antigo1', ENGLISH));
  });

  it('keeps a newer version as unavailable, not as an error', async () => {
    await publish('futuro1', { ...example, schemaVersion: 99 });

    const response = await visit('futuro1', ENGLISH);

    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('never caches the error and never answers 304 for it', async () => {
    await publish('quebrado2', 'not json');

    const first = await visit('quebrado2', { ...ENGLISH, 'if-none-match': '*' });
    const second = await visit('quebrado2', { ...ENGLISH, 'if-none-match': '*' });

    expect(first.status).toBe(500);
    expect(second.status).toBe(500);
    expect(await caches.default.match('https://quebrado2.plovatto.dev/')).toBeUndefined();
  });
});

describe('a language page that cannot be trusted', () => {
  const validJson = JSON.stringify(spanish());

  it.each([
    ['cut in the middle', validJson.slice(0, validJson.length >> 1)],
    ['not JSON at all', 'not json'],
    ['a list', '[]'],
    ['null', 'null'],
  ])('answers a friendly error for a language page that is %s', async (_name, page) => {
    await publishLanguage('idioma2', page);

    await expectFriendlyError(await visitSpanish('idioma2', ENGLISH));
  });

  it.each([
    ['no version', spanish({ schemaVersion: undefined })],
    ['version 0', spanish({ schemaVersion: 0 })],
    ['a text version', spanish({ schemaVersion: '6' })],
    ['a field next to the known ones', spanish({ owner: 'someone@example.com' })],
    ['a field inside the meta', spanish({ meta: { title: 'a', description: 'b', secret: 'x' } })],
    ['a language outside the closed set', spanish({ i18n: { ...example.i18n, main: 'xx' } })],
    ['a theme color that is not hex', spanish({ theme: { ...example.theme, accent: 'red' } })],
    ['a missing nav', spanish({ nav: undefined })],
  ])('answers a friendly error for %s, with nothing of the page', async (_name, page) => {
    await publishLanguage('idioma3', page);

    await expectFriendlyError(await visitSpanish('idioma3', ENGLISH));
    expect(await caches.default.match('https://idioma3.plovatto.dev/es/')).toBeUndefined();
  });

  it.each(NESTED_BREAKS)(
    'answers a friendly error for %s, with nothing of the page',
    async (_name, changes) => {
      await publishLanguage('idioma5', spanish(changes));

      await expectFriendlyError(await visitSpanish('idioma5', ENGLISH));
      expect(await caches.default.match('https://idioma5.plovatto.dev/es/')).toBeUndefined();
    },
  );

  it('refuses a language page larger than the site limit before parsing it', async () => {
    const text = ' '.repeat(LIMITS.siteBytes + 1);
    await publishLanguage('idioma4', text);
    const parse = vi.spyOn(JSON, 'parse');

    await expectFriendlyError(await visitSpanish('idioma4', ENGLISH));

    expect(parse.mock.calls.filter(([argument]) => argument === text)).toHaveLength(0);
  });
});

describe('work of the whole page route', () => {
  it('serves the largest page with one parse, no validation and two short digests (etag and placeholder style)', async () => {
    const json = JSON.stringify(largeSite(false));
    expect(json.length).toBeGreaterThan(200 * 1024);
    await publish('custo2', json);
    const parse = vi.spyOn(JSON, 'parse');
    const validate = vi.spyOn(siteSchema, 'safeParse');
    const digest = vi.spyOn(crypto.subtle, 'digest');

    expect((await visit('custo2')).status).toBe(200);

    expect(parse.mock.calls.filter(([text]) => text === json)).toHaveLength(1);
    expect(validate).not.toHaveBeenCalled();
    expectShortDigests(digest, 2);
  });

  it('answers a repeated visit with 304 from the cached copy, with no reads and no digest', async () => {
    await publish('custo3');
    const etag = await etagOf('custo3');
    const { hostReads, objectReads, objectHeads } = await stillStorage(
      { BUCKET, SITE_HOSTS },
      ['host:custo3.plovatto.dev'],
      ['sites/id-custo3/published.json'],
    );
    const digest = vi.spyOn(crypto.subtle, 'digest');

    await expect(
      assertCpuBudget(async () => {
        expect((await visit('custo3', { 'if-none-match': etag })).status).toBe(304);
      }),
    ).resolves.toBeUndefined();

    expect(hostReads).not.toHaveBeenCalled();
    expect(objectReads).not.toHaveBeenCalled();
    expect(objectHeads).not.toHaveBeenCalled();
    expect(digest).not.toHaveBeenCalled();
  });
});

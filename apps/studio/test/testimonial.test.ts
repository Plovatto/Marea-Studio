import { createTranslator } from '@marea/i18n';
import { testimonialFormText, testimonialSend } from '@marea/i18n/site';
import {
  consentVersion,
  LIMITS,
  publishedLanguageKey,
  siteSchema,
  withoutDeadAppSections,
} from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { createSection } from '../app/lib/sections.ts';
import { defaultSite } from '../app/sites/default-site.ts';
import { pagesOf } from '../app/sites/translate.server.ts';
import { sendTestimonial } from '../app/apps/testimonial.server.ts';
import {
  visitorTest as test,
  publishPage,
  expectAnswer,
  errorOf,
  countRows,
  addressOf,
} from './visitor-kit.ts';
import { visitorSuite } from './visitor-suite.ts';
import { SITE_ID } from './shared-kit.ts';

const SECTION = 'testimsec01';
const SECRET = 'Ana Private Núñez 😀';
const OTHER = '01890000-0000-7000-8000-000000000002';
const ORIGIN = `https://${addressOf(0)}`;
const NOW = Date.UTC(2026, 1, 1, 12);
const t = createTranslator(testimonialSend);

interface PageOptions {
  enabled?: boolean;
  hosted?: string;
  hidden?: boolean;
  hideItems?: boolean;
  stripped?: boolean;
}

function pageJson({
  enabled = true,
  hosted = SECTION,
  hidden = false,
  hideItems = false,
  stripped = false,
}: PageOptions = {}) {
  const section = createSection('testimonials', SECTION, 'en');
  const draft = defaultSite('Loja', 'en');
  const site = siteSchema.parse({
    ...draft,
    sections: [...draft.sections, { ...section, hidden, hide: hideItems ? { itens: true } : {} }],
    apps: {
      testimonial_requests: { enabled, config: { sectionId: hosted } },
      translation: {
        enabled: true,
        config: { languages: ['pt-BR'], switcher: 'footer', doNotTranslate: [] },
      },
    },
  });
  return JSON.stringify(stripped ? withoutDeadAppSections(site) : site);
}

let serial = 0;

const body = (patch: object = {}, lang: 'en' | 'pt-BR' = 'en') => ({
  requestId: `request-${String(++serial).padStart(10, '0')}`,
  form: consentVersion(testimonialFormText(lang)),
  lang,
  author: SECRET,
  role: 'Owner, Loja',
  text: 'Great service, with accents: ação and 😀.',
  showName: true,
  turnstile: 'token',
  ...patch,
});

interface Row {
  site_id: string;
  request_id: string;
  status: string;
  author: string;
  role: string;
  text: string;
  show_name: number;
  lang: string;
  consent_version: string;
  consent_text: string;
  created_at: number;
}

const rows = async () =>
  (await test.DB.prepare('select * from testimonial_submissions order by id').all<Row>()).results;

const total = () => countRows('testimonial_submissions');

const fill = (siteId: string, count: number, status: string) =>
  test.DB.prepare(
    `with recursive n(i) as (select 0 union all select i + 1 from n where i < ?)
     insert into testimonial_submissions
       (id, site_id, request_id, status, author, role, text, show_name, lang, consent_version, consent_text, created_at, updated_at)
     select '01890000-0000-7000-8000-' || printf('%012d', i), ?, 'old-request-' || printf('%08d', i), ?,
       'Old', '', 'text', 1, 'en', '0123456789abcdef', 'q', 1, 1
     from n`,
  )
    .bind(count - 1, siteId, status)
    .run();

const { request, deps, send } = visitorSuite({
  scope: 'testimonial',
  table: 'testimonial_submissions',
  secret: SECRET,
  site: SITE_ID,
  other: OTHER,
  origin: ORIGIN,
  now: NOW,
  body: (patch) => body(patch),
  invalid: () => body({ text: '' }),
  path: '/api/depoimento/enviar',
  page: pageJson,
  call: sendTestimonial,
  turnOff: () => publishPage(SITE_ID, pageJson({ enabled: false })),
  badPatches: [
    ['no choice for the name', { showName: undefined }],
    ['the choice as text', { showName: 'true' }],
    ['no language', { lang: undefined }],
    ['a version with the wrong shape', { form: 'ZZZ' }],
    ['a name that is not text', { author: 12 }],
  ],
  pages: [
    ['the app being off', pageJson({ enabled: false })],
    ['the section being hidden', pageJson({ hidden: true })],
    ['the items being hidden', pageJson({ hideItems: true })],
    [
      'the app pointing at another section',
      JSON.stringify({
        ...JSON.parse(pageJson()),
        apps: { testimonial_requests: { enabled: true, config: { sectionId: 'faq0000001' } } },
      }),
    ],
  ],
  unavailable: 'testimonial.unavailable',
});

describe('sending a testimonial', () => {
  it('stores it waiting for review with the words, the choice, the language and the consent that was shown', async () => {
    const response = await send(body({ author: '  Ana  ', role: ' Owner ' }));

    expect(response.status).toBe(201);
    const [row, ...rest] = await rows();
    expect(rest).toEqual([]);
    expect(row).toMatchObject({
      site_id: SITE_ID,
      status: 'pending',
      author: 'Ana',
      role: 'Owner',
      show_name: 1,
      lang: 'en',
      consent_text: testimonialFormText('en'),
      consent_version: consentVersion(testimonialFormText('en')),
      created_at: NOW,
    });
  });

  it('keeps the choice of staying anonymous and an empty role', async () => {
    await send(body({ showName: false, role: '' }));

    expect(await rows()).toMatchObject([{ show_name: 0, role: '' }]);
  });

  it.each([
    ['a name of 80 characters', { author: 'ç'.repeat(80) }, 201],
    ['a name of 81 characters', { author: 'ç'.repeat(81) }, 400],
    ['a role of 81 characters', { role: 'a'.repeat(81) }, 400],
    ['a text of 600 emoji', { text: '😀'.repeat(600) }, 201],
    ['a text of 601 emoji', { text: '😀'.repeat(601) }, 400],
    ['a blank name', { author: '   ' }, 400],
    ['a blank text', { text: ' \n ' }, 400],
    ['a control character in the name', { author: 'Ana\u0007' }, 400],
  ])('answers for %s', async (_label, patch, status) => {
    const response = await send(body(patch));

    expect(response.status).toBe(status);
    expect(await total()).toBe(status === 201 ? 1 : 0);
  });

  it('refuses a body above the size cap before reading it', async () => {
    await expectAnswer(await send(body({ text: 'a'.repeat(9000) })), 413, 'request.invalid');
  });

  it('applies a repeated request id once and keeps the first words', async () => {
    const payload = body();

    const first = await send(payload);
    const again = await send({ ...payload, text: 'Edited words' });

    expect([first.status, again.status]).toEqual([201, 201]);
    expect((await rows()).map((row) => row.text)).toEqual([payload.text]);
  });

  it('takes an edited retry with a new request id as a new testimonial', async () => {
    await send(body());
    await send(body({ text: 'Edited words' }));

    expect(await total()).toBe(2);
  });

  it('counts the same words of two sites apart', async () => {
    await send();
    const other = await sendTestimonial(
      request(body(), { origin: `https://${addressOf(1)}` }),
      deps({ cdata: OTHER }),
    );

    expect(other.status).toBe(201);
    expect(new Set((await rows()).map((row) => row.site_id))).toEqual(new Set([SITE_ID, OTHER]));
  });
});

describe('the form of the page', () => {
  it('answers stale when the form text is not the one of the server', async () => {
    const stale = await send(body({ form: consentVersion('An older question') }));
    const fresh = await send(body());

    expect([stale.status, await errorOf(stale)]).toEqual([409, 'testimonial.stale']);
    expect(fresh.status).toBe(201);
    expect(await total()).toBe(1);
  });

  it('answers stale for the hash of the question alone, so a change of the choice labels is noticed', async () => {
    const questionOnly = await send(body({ form: consentVersion(t('en', 'permissionLegend')) }));

    expect(await errorOf(questionOnly)).toBe('testimonial.stale');
    expect(await total()).toBe(0);
  });

  it('answers unavailable once the app was turned off and works again after a new publish', async () => {
    await publishPage(SITE_ID, pageJson({ enabled: false }));
    const off = await send();
    await publishPage(SITE_ID, pageJson());

    expect(await errorOf(off)).toBe('testimonial.unavailable');
    expect((await send()).status).toBe(201);
  });

  it('works on a page made by the real publish step and refuses one it stripped', async () => {
    await publishPage(SITE_ID, pageJson({ stripped: true }));
    const live = await send();
    await publishPage(SITE_ID, pageJson({ enabled: false, stripped: true }));
    const gone = await send();

    expect(live.status).toBe(201);
    expect(await errorOf(gone)).toBe('testimonial.unavailable');
  });
});

async function publishLanguage(options: PageOptions = {}) {
  await publishPage(SITE_ID, pageJson());
  const languagePages = pagesOf(siteSchema.parse(JSON.parse(pageJson(options))), ['pt-BR']);
  await test.BUCKET.put(publishedLanguageKey(SITE_ID, 'pt-BR'), languagePages['pt-BR'] ?? '');
}

describe('a page in another language', () => {
  it('stores the question of the translated page that the visitor saw', async () => {
    await publishLanguage();

    const translated = await send(body({}, 'pt-BR'));

    expect(translated.status).toBe(201);
    expect(await rows()).toMatchObject([
      {
        lang: 'pt-BR',
        consent_text: testimonialFormText('pt-BR'),
        consent_version: consentVersion(testimonialFormText('pt-BR')),
      },
    ]);
  });

  it('answers stale for the version of another language', async () => {
    await publishLanguage();

    const response = await send(body({ form: consentVersion(testimonialFormText('en')) }, 'pt-BR'));

    expect(await errorOf(response)).toBe('testimonial.stale');
    expect(await total()).toBe(0);
  });

  it('answers unavailable for a language with no published page and for one whose form was stripped', async () => {
    await publishLanguage({ enabled: false, stripped: true });

    const stripped = await send(body({}, 'pt-BR'));
    const missing = await send(body({ lang: 'es' }));
    const main = await send(body());

    expect(await errorOf(stripped)).toBe('testimonial.unavailable');
    expect(await errorOf(missing)).toBe('testimonial.unavailable');
    expect(main.status).toBe(201);
  });
});

describe('the waiting list of a site', () => {
  it('takes 200 waiting and answers its own error code for the next', async () => {
    await fill(SITE_ID, LIMITS.testimonialPending - 1, 'pending');

    const last = await send();
    const over = await send();

    expect(last.status).toBe(201);
    expect([over.status, await errorOf(over)]).toEqual([409, 'testimonial.full']);
    expect(await total()).toBe(LIMITS.testimonialPending);
  });

  it('answers success to the retry of the request that filled the list', async () => {
    await fill(SITE_ID, LIMITS.testimonialPending - 1, 'pending');
    const payload = body();
    await send(payload);

    expect((await send(payload)).status).toBe(201);
    expect(await total()).toBe(LIMITS.testimonialPending);
  });

  it('does not count the approved and refused ones, nor another site', async () => {
    await fill(SITE_ID, LIMITS.testimonialPending, 'approved');
    await fill(OTHER, LIMITS.testimonialPending, 'pending');

    expect((await send()).status).toBe(201);
  });
});

import {
  consentVersion,
  LIMITS,
  publishedLanguageKey,
  siteSchema,
  sourceHashOf,
  withoutDeadAppSections,
} from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { joinMailingList } from '../app/apps/newsletter.server.ts';
import { createSection } from '../app/lib/sections.ts';
import { defaultSite } from '../app/sites/default-site.ts';
import { pagesOf } from '../app/sites/translate.server.ts';
import { visitorSuite } from './visitor-suite.ts';
import {
  addressOf,
  countRows,
  errorOf,
  expectAnswer,
  publishPage,
  visitorTest as test,
} from './visitor-kit.ts';
import { SITE_ID } from './shared-kit.ts';

const OTHER = '01890000-0000-7000-8000-000000000002';
const NOW = Date.UTC(2026, 1, 1, 12);
const ORIGIN = `https://${addressOf(0)}`;
const SECTION = 'newslettr01';
const CONSENT = 'I agree to receive your news, with accents: ação, ü and 😀.';
const EMAIL = 'ana.private@example.test';

interface PageOptions {
  enabled?: boolean;
  hosted?: string;
  consent?: string;
  hidden?: boolean;
  hideList?: boolean;
  stripped?: boolean;
  translated?: string;
}

function pageJson({
  enabled = true,
  hosted = SECTION,
  consent = CONSENT,
  hidden = false,
  hideList = false,
  stripped = false,
  translated,
}: PageOptions = {}) {
  const section = createSection('newsletter', SECTION, 'en');
  if (section.type !== 'newsletter') throw new Error('fixture');
  const draft = defaultSite('Loja', 'en');
  const site = siteSchema.parse({
    ...draft,
    sections: [
      ...draft.sections,
      {
        ...section,
        hidden,
        hide: hideList ? { itens: true } : {},
        content: { ...section.content, consent },
      },
    ],
    apps: {
      mailing_list: { enabled, config: { sectionId: hosted } },
      ...(translated === undefined
        ? {}
        : {
            translation: {
              enabled: true,
              config: { languages: ['pt-BR'], switcher: 'footer', doNotTranslate: [] },
            },
          }),
    },
    translations:
      translated === undefined
        ? undefined
        : {
            'pt-BR': {
              [`s.${SECTION}.c.consent`]: {
                text: translated,
                sourceHash: sourceHashOf(consent),
                status: 'manual',
              },
            },
          },
  });
  return JSON.stringify(stripped ? withoutDeadAppSections(site) : site);
}

let serial = 0;

const nextRequestId = () => `request-${String(++serial).padStart(10, '0')}`;

const body = (patch: object = {}, consent = CONSENT) => ({
  requestId: nextRequestId(),
  form: consentVersion(consent),
  lang: 'en',
  email: EMAIL,
  consent: true,
  turnstile: 'token',
  ...patch,
});

interface Row {
  site_id: string;
  request_id: string;
  email: string;
  consent_text: string;
  consent_version: string;
  consented_at: number;
}

const contacts = async () =>
  (
    await test.DB.prepare(
      'select site_id, request_id, email, consent_text, consent_version, consented_at from mailing_contacts order by id',
    ).all<Row>()
  ).results;

const total = (table = 'mailing_contacts') => countRows(table);

const publish = publishPage;

const fill = (siteId: string, count: number) =>
  test.DB.prepare(
    `with recursive n(i) as (select 0 union all select i + 1 from n where i < ?)
     insert into mailing_contacts (id, site_id, request_id, email, consent_text, consent_version, consented_at)
     select '01890000-0000-7000-8000-' || printf('%012d', i), ?, 'old-request-' || printf('%08d', i),
       'old' || i || '@example.test', 'text', '0123456789abcdef', 1
     from n`,
  )
    .bind(count - 1, siteId)
    .run();

const { request, deps, send } = visitorSuite({
  scope: 'newsletter',
  table: 'mailing_contacts',
  secret: EMAIL,
  site: SITE_ID,
  other: OTHER,
  origin: ORIGIN,
  now: NOW,
  body: (patch) => body(patch),
  invalid: () => body({ email: 'broken' }),
  path: '/api/lista/entrar',
  page: pageJson,
  call: joinMailingList,
  turnOff: () => publish(SITE_ID, pageJson({ enabled: false })),
  badPatches: [
    ['consent missing', { consent: undefined }],
    ['consent false', { consent: false }],
    ['consent as text', { consent: 'true' }],
    ['a version with the wrong shape', { form: 'ZZZ' }],
    ['no language', { lang: undefined }],
    ['an e-mail that is not text', { email: 12 }],
  ],
  pages: [
    ['the app being off', pageJson({ enabled: false })],
    ['the section being hidden', pageJson({ hidden: true })],
    ['the form part hidden', pageJson({ hideList: true })],
    [
      'the app pointing at another section',
      JSON.stringify({
        ...JSON.parse(pageJson()),
        apps: { mailing_list: { enabled: true, config: { sectionId: 'faq0000001' } } },
      }),
    ],
  ],
  unavailable: 'newsletter.unavailable',
});

describe('signing up to the mailing list', () => {
  it('stores the e-mail trimmed and in lower case with the consent text, its version and the moment', async () => {
    const response = await send(body({ email: '  Ana.Private@Example.TEST ' }));

    expect(response.status).toBe(201);
    const [row, ...rest] = await contacts();
    expect(rest).toEqual([]);
    expect(row).toMatchObject({
      site_id: SITE_ID,
      email: EMAIL,
      consent_text: CONSENT,
      consent_version: consentVersion(CONSENT),
      consented_at: NOW,
    });
  });

  it('takes an e-mail of exactly 254 characters and refuses one more', async () => {
    const edge = `${'a'.repeat(254 - '@example.test'.length)}@example.test`;

    expect((await send(body({ email: edge }))).status).toBe(201);
    const over = await send(body({ email: `a${edge}` }));

    expect(over.status).toBe(400);
    expect(await errorOf(over)).toBe('request.invalid');
    expect(await total()).toBe(1);
  });

  it.each([
    ['no domain', 'ana@'],
    ['no at sign', 'ana.example.test'],
    ['blank', '   '],
    ['empty', ''],
    ['two at signs', 'ana@@example.test'],
    ['a space inside', 'an a@example.test'],
    ['no top level', 'ana@example'],
    ['an accent', 'âna@example.test'],
    ['an emoji', 'ana😀@example.test'],
    ['an accent in the domain', 'ana@exämple.test'],
    ['the Kelvin sign that lowers to k', 'ana@example\u212A.test'],
    ['a line break', 'ana@example.test\nbcc@example.test'],
    ['a comma list', 'ana@example.test,bob@example.test'],
  ])('refuses an e-mail with %s', async (_label, email) => {
    const response = await send(body({ email }));

    await expectAnswer(response, 400, 'request.invalid');
    expect(await total()).toBe(0);
  });

  it('refuses an e-mail above the size cap before reading it as a form', async () => {
    const response = await send(body({ email: 'a'.repeat(5000) }));

    await expectAnswer(response, 413, 'request.invalid');
  });
});

describe('the same person signing up again', () => {
  it('answers the same success for a repeated e-mail in any case and keeps one row', async () => {
    const first = await send();
    const again = await send(body({ email: EMAIL.toUpperCase() }));

    expect(again.status).toBe(first.status);
    expect(await again.json()).toEqual(await first.json());
    expect(await total()).toBe(1);
  });

  it('applies a repeated request id once', async () => {
    const payload = body();

    const first = await send(payload);
    const again = await send(payload);

    expect([first.status, again.status]).toEqual([201, 201]);
    expect(await total()).toBe(1);
  });

  it('keeps the first row when the same request id comes with another e-mail', async () => {
    const payload = body();
    await send(payload);

    const again = await send({ ...payload, email: 'other@example.test' });

    expect(again.status).toBe(201);
    expect((await contacts()).map((row) => row.email)).toEqual([EMAIL]);
  });

  it('lets the same e-mail sign up on two sites and counts each apart', async () => {
    await send();
    const other = await joinMailingList(
      request(body(), { origin: `https://${addressOf(1)}` }),
      deps({ cdata: OTHER }),
    );

    expect(other.status).toBe(201);
    expect((await contacts()).map((row) => row.site_id)).toEqual(
      expect.arrayContaining([SITE_ID, OTHER]),
    );
    expect(await total()).toBe(2);
  });

  it('lets a person who was removed sign up again', async () => {
    await send();
    await test.DB.prepare('delete from mailing_contacts').run();

    const response = await send();

    expect(response.status).toBe(201);
    expect(await total()).toBe(1);
  });
});

describe('the consent text', () => {
  it('answers stale when the owner changed the text after the page was opened', async () => {
    const changed = 'A new consent text';
    await publish(SITE_ID, pageJson({ consent: changed }));

    const stale = await send(body());
    const fresh = await send(body({}, changed));

    expect(stale.status).toBe(409);
    expect(await errorOf(stale)).toBe('newsletter.stale');
    expect(fresh.status).toBe(201);
    const [row] = await contacts();
    expect(row).toMatchObject({
      consent_text: changed,
      consent_version: consentVersion(changed),
    });
  });

  it('counts a one-letter change and a different accent form as a new version', () => {
    expect(consentVersion(CONSENT)).not.toBe(consentVersion(`${CONSENT}.`));
    expect(consentVersion('ação')).toBe(consentVersion('ação'.normalize('NFD')));
    expect(consentVersion(CONSENT)).toMatch(/^[0-9a-f]{16}$/);
  });
});

const TRANSLATED = 'Concordo em receber as novidades, com acentuação: ação.';

async function publishWithLanguage(options: PageOptions = {}) {
  const json = pageJson({ translated: TRANSLATED, ...options });
  await publish(SITE_ID, json);
  const pages = pagesOf(siteSchema.parse(JSON.parse(json)), ['pt-BR']);
  await test.BUCKET.put(publishedLanguageKey(SITE_ID, 'pt-BR'), pages['pt-BR'] ?? '');
}

describe('a page in another language', () => {
  it('stores the text of the translated page that the visitor accepted', async () => {
    await publishWithLanguage();

    const translated = await send(body({ lang: 'pt-BR' }, TRANSLATED));
    const main = await send(body({ email: 'bob@example.test' }));

    expect([translated.status, main.status]).toEqual([201, 201]);
    expect((await contacts()).map((row) => [row.consent_text, row.consent_version])).toEqual(
      expect.arrayContaining([
        [TRANSLATED, consentVersion(TRANSLATED)],
        [CONSENT, consentVersion(CONSENT)],
      ]),
    );
    expect(await total()).toBe(2);
  });

  it('answers stale for the text of another language and for an old translation', async () => {
    await publishWithLanguage();
    const other = await send(body({ lang: 'pt-BR' }));
    await publishWithLanguage({ translated: 'Outro texto.' });
    const old = await send(body({ lang: 'pt-BR' }, TRANSLATED));

    expect(await errorOf(other)).toBe('newsletter.stale');
    expect(await errorOf(old)).toBe('newsletter.stale');
    expect(await total()).toBe(0);
  });

  it.each([
    ['a language with no published page', 'es'],
    ['a language of the translation app that is not published yet', 'pt-BR'],
  ])('answers unavailable for %s', async (_label, lang) => {
    await publish(SITE_ID, pageJson({ translated: TRANSLATED }));
    await test.BUCKET.delete(publishedLanguageKey(SITE_ID, 'pt-BR'));

    const response = await send(body({ lang }, TRANSLATED));

    await expectAnswer(response, 409, 'newsletter.unavailable');
    expect(await total()).toBe(0);
  });

  it('refuses a language outside the closed list', async () => {
    await publishWithLanguage();

    await expectAnswer(await send(body({ lang: 'xx' })), 400, 'request.invalid');
  });
});

describe('a page published by the real publish step', () => {
  it('takes a sign-up from a default newsletter section', async () => {
    await publish(SITE_ID, pageJson({ stripped: true }));

    expect((await send()).status).toBe(201);
  });

  it('answers unavailable once the publish step stripped the section', async () => {
    await publish(SITE_ID, pageJson({ enabled: false, stripped: true }));

    const response = await send();

    expect(await errorOf(response)).toBe('newsletter.unavailable');
  });
});

describe('the app and the page', () => {
  it('works again after the page is published again', async () => {
    await publish(SITE_ID, pageJson({ enabled: false }));
    await send();
    await publish(SITE_ID, pageJson());

    expect((await send()).status).toBe(201);
  });
});

describe('the list of a site', () => {
  it('takes 2,000 contacts and answers its own error code for the next', async () => {
    await fill(SITE_ID, LIMITS.newsletterContacts - 1);

    const last = await send();
    const over = await send(body({ email: 'next@example.test' }));

    expect(last.status).toBe(201);
    expect(over.status).toBe(409);
    expect(await errorOf(over)).toBe('newsletter.full');
    expect(await total()).toBe(LIMITS.newsletterContacts);
  });

  it('answers a listed and an unlisted e-mail alike when the list is full', async () => {
    await send();
    await fill(SITE_ID, LIMITS.newsletterContacts - 1);

    const listed = await send(body());
    const unlisted = await send(body({ email: 'next@example.test' }));

    expect(listed.status).toBe(unlisted.status);
    expect(await errorOf(listed)).toBe('newsletter.full');
    expect(await errorOf(unlisted)).toBe('newsletter.full');
    expect(await total()).toBe(LIMITS.newsletterContacts);
  });

  it('answers success to the retry of the request that filled the list', async () => {
    await fill(SITE_ID, LIMITS.newsletterContacts - 1);
    const payload = body();
    await send(payload);

    expect((await send(payload)).status).toBe(201);
    expect(await total()).toBe(LIMITS.newsletterContacts);
  });

  it('does not count the contacts of another site', async () => {
    await fill(OTHER, LIMITS.newsletterContacts);

    expect((await send()).status).toBe(201);
  });
});

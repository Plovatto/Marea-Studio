import { siteSchema } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  APPS,
  disableApp,
  enableApp,
  mailingAction,
  mailingCsv,
  publishedConsent,
  publishedMainLanguage,
  releaseAppSection,
  visibleModules,
} from '../src/index.ts';
import { csvCell } from '../src/mailing.ts';
import { base, faq, newsletter } from './fixtures.ts';

const withoutHost = siteSchema.parse({
  ...base,
  sections: base.sections.filter((section) => section.type !== 'newsletter'),
});

const published = (patch: { app?: object; section?: object; hosted?: string } = {}) => ({
  apps: {
    mailing_list: {
      enabled: true,
      config: { sectionId: patch.hosted ?? newsletter.id },
      ...patch.app,
    },
  },
  sections: [
    { ...faq, hide: {} },
    { ...newsletter, hide: {}, ...patch.section },
  ],
});

describe('enableApp for the mailing list app', () => {
  it('links the newsletter section the page already has', () => {
    const on = enableApp(base, 'mailing_list', newsletter);

    expect(on.sections).toBe(base.sections);
    expect(on.apps.mailing_list).toEqual({ enabled: true, config: { sectionId: newsletter.id } });
  });

  it('adds the section it was given when the page has none, up to the section limit', () => {
    const on = enableApp(withoutHost, 'mailing_list', newsletter);

    expect(on.sections.at(-1)?.id).toBe(newsletter.id);
    expect(on.apps.mailing_list?.config.sectionId).toBe(newsletter.id);
  });

  it('refuses a section of another type', () => {
    expect(enableApp(withoutHost, 'mailing_list', faq)).toBe(withoutHost);
  });

  it('turns the app off and on again without changing its section, and releases it with the section', () => {
    const on = enableApp(base, 'mailing_list', newsletter);
    const off = disableApp(on, 'mailing_list');

    expect(off.apps.mailing_list?.enabled).toBe(false);
    expect(enableApp(off, 'mailing_list', newsletter).apps.mailing_list?.enabled).toBe(true);
    expect(releaseAppSection(on, newsletter.id).apps.mailing_list).toBeUndefined();
  });

  it('is registered with the section type of the app and a config of its own section only', () => {
    expect(APPS.mailing_list.sectionType).toBe('newsletter');
    expect(APPS.mailing_list.defaultConfig('newslettr01')).toEqual({ sectionId: 'newslettr01' });
  });
});

describe('the consent text of the published page', () => {
  it('reads it from the section the app hosts', () => {
    expect(publishedConsent(published())).toBe(newsletter.content.consent);
  });

  it.each([
    ['the app is off', { app: { enabled: false } }],
    ['the app points elsewhere', { hosted: 'faq0000001' }],
    ['the section is hidden', { section: { hidden: true } }],
    ['the form part is hidden', { section: { hide: { itens: true } } }],
    ['the consent text is empty', { section: { content: { consent: '' } } }],
    ['the consent text is missing', { section: { content: {} } }],
  ])('is undefined when %s', (_label, patch) => {
    expect(publishedConsent(published(patch))).toBeUndefined();
  });

  it.each([null, undefined, 'text', 12, [], {}, { apps: {} }, { apps: {}, sections: [] }])(
    'is undefined for a page that is %j',
    (page) => {
      expect(publishedConsent(page)).toBeUndefined();
    },
  );

  it('accepts a page published with hide that has no form key', () => {
    expect(publishedConsent(published({ section: { hide: {} } }))).toBeTruthy();
  });
});

describe('the delete action of the panel', () => {
  const id = '01890000-0000-7000-8000-000000000001';

  it('takes a lower case version 7 id with the confirmation', () => {
    expect(
      mailingAction.safeParse({ action: 'delete', contactId: id, confirm: true }).success,
    ).toBe(true);
    expect(
      mailingAction.parse({ action: 'delete', contactId: id.toUpperCase(), confirm: true })
        .contactId,
    ).toBe(id);
  });

  it.each([
    ['no confirmation', { confirm: undefined }],
    ['a false confirmation', { confirm: false }],
    ['a version 4 id', { contactId: '3f2b8c1e-5a4d-4e8b-9c7a-1d2e3f4a5b6c' }],
    ['another action', { action: 'mark' }],
    ['an unknown field', { extra: 1 }],
  ])('refuses %s', (_label, patch) => {
    const input = { action: 'delete', contactId: id, confirm: true, ...patch };

    expect(mailingAction.safeParse(input).success).toBe(false);
  });
});

describe('the mailing module of the panel', () => {
  const page = { apps: { mailing_list: { enabled: true } } };

  it('is open to the owner and the team and never to finance', () => {
    expect(visibleModules(page, 'owner')).toEqual(['mailing']);
    expect(visibleModules(page, 'equipe')).toEqual(['mailing']);
    expect(visibleModules(page, 'financeiro')).toEqual([]);
  });

  it('closes with the app unless people are still on the list', () => {
    const off = { apps: { mailing_list: { enabled: false } } };

    expect(visibleModules(off, 'owner')).toEqual([]);
    expect(visibleModules(off, 'owner', ['mailing'])).toEqual(['mailing']);
  });
});

describe('csvCell', () => {
  it.each(['=1+1', '+1', '-1', '@sum', '\tcmd'])(
    'neutralises a cell that starts with %j',
    (cell) => {
      expect(csvCell(cell)).toBe(`'${cell}`);
    },
  );

  it('neutralises and quotes a cell that starts with a carriage return', () => {
    expect(csvCell('\rcmd')).toBe(`"'\rcmd"`);
  });

  it('quotes a cell with a comma, a quote or a line break and doubles the quotes', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('a;b')).toBe('"a;b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('one\ntwo')).toBe('"one\ntwo"');
  });

  it('quotes a neutralised cell that also needs quotes', () => {
    expect(csvCell('=A1,B1')).toBe(`"'=A1,B1"`);
  });

  it('leaves plain text, accents and emoji alone', () => {
    expect(csvCell('ana@example.test')).toBe('ana@example.test');
    expect(csvCell('ação 😀 — ü')).toBe('ação 😀 — ü');
    expect(csvCell('')).toBe('');
    expect(csvCell('a-b+c=d@e')).toBe('a-b+c=d@e');
  });
});

describe('mailingCsv', () => {
  const row = (patch: object = {}) => ({
    email: 'ana@example.test',
    consentedAt: Date.UTC(2026, 0, 2, 3, 4, 5),
    consentVersion: '0123456789abcdef',
    consentText: 'I agree',
    ...patch,
  });

  it('starts with a byte order mark and the header and ends every line with CRLF', () => {
    const csv = mailingCsv([row()]);

    expect(csv).toBe(
      '\uFEFFemail,consented_at,consent_version,consent_text\r\n' +
        'ana@example.test,2026-01-02T03:04:05.000Z,0123456789abcdef,I agree\r\n',
    );
  });

  it('has only the header for an empty list', () => {
    expect(mailingCsv([])).toBe('\uFEFFemail,consented_at,consent_version,consent_text\r\n');
  });

  it('neutralises the e-mail and the consent text of every row', () => {
    const csv = mailingCsv([row({ email: '-x@example.test', consentText: '=cmd|x' })]);

    expect(csv).toContain("'-x@example.test,");
    expect(csv).toContain(",'=cmd|x\r\n");
  });
});

describe('the main language of a published page', () => {
  it('reads it from the page', () => {
    expect(publishedMainLanguage({ i18n: { main: 'pt-BR', enabled: ['pt-BR'] } })).toBe('pt-BR');
  });

  it.each([null, 'text', {}, { i18n: {} }, { i18n: { main: 3 } }])(
    'is undefined for %j',
    (page) => {
      expect(publishedMainLanguage(page)).toBeUndefined();
    },
  );
});

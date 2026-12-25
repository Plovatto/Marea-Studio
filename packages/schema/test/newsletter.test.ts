import freeButton from '../examples/free-button.json' with { type: 'json' };
import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import {
  APP_IDS,
  APP_SECTION_TYPES,
  collectFields,
  consentVersion,
  hasVisibleSection,
  hostsSection,
  isDeadAppSection,
  isPublishedSection,
  LIMITS,
  mailingListConfigSchema,
  NEWSLETTER_ERRORS,
  newsletterAnswerSchema,
  newsletterEmailSchema,
  newsletterRequestSchema,
  sectionForm,
  sectionSchema,
  siteNeedsVisitorCheck,
  siteSchema,
  withoutDeadAppSections,
  type Site,
} from '../src/index.ts';

const HOST = 'newslettr01';

const base = siteSchema.parse({
  ...example,
  sections: example.sections.filter(
    (entry) => entry.type !== 'contact' && entry.type !== 'booking',
  ),
});

const section = base.sections.find((entry) => entry.id === HOST);
if (section?.type !== 'newsletter') throw new Error('fixture');

const other = base.sections.find((entry) => entry.type === 'faq');
if (!other) throw new Error('fixture');

const draft = (apps: Site['apps'], target: string = HOST): Site =>
  siteSchema.parse({
    ...base,
    nav: {
      ...base.nav,
      button: { text: 'Join', targetSectionId: target },
      links: [
        { text: 'List', targetSectionId: target },
        { text: 'Home', targetSectionId: base.sections[0]?.id },
      ],
    },
    sections: base.sections.map((entry, index) =>
      index === 0
        ? {
            ...entry,
            free: [
              {
                ...freeButton,
                id: 'freebutton1',
                text: 'Join',
                targetSectionId: target,
              },
            ],
          }
        : entry,
    ),
    apps,
  });

const hostedBy = (sectionId: string, enabled = true): Site['apps'] => ({
  mailing_list: { enabled, config: { sectionId } },
});

const valid = (patch: object) => sectionSchema.safeParse({ ...section, ...patch }).success;

describe('newsletter section', () => {
  it('has a title, a button and a consent text and no items', () => {
    expect(sectionForm('newsletter').maxItems).toBe(0);
    expect(sectionForm('newsletter').content.map((field) => field.path.join('.'))).toEqual([
      'title',
      'subtitle',
      'button',
      'consent',
    ]);
  });

  it.each([
    ['an empty consent text', { consent: '' }],
    ['a consent text of 301 characters', { consent: 'a'.repeat(LIMITS.newsletterConsent + 1) }],
    ['a consent text with a line break', { consent: 'one\ntwo' }],
    ['an empty button', { button: '' }],
    ['no button', { button: undefined }],
    ['no consent text', { consent: undefined }],
    ['an unknown field', { extra: 'x' }],
  ])('refuses %s', (_label, patch) => {
    expect(valid({ content: { ...section.content, ...patch } })).toBe(false);
  });

  it('takes a consent text of exactly 300 characters, with accents and emoji', () => {
    expect(valid({ content: { ...section.content, consent: 'ç'.repeat(300) } })).toBe(true);
    expect(valid({ content: { ...section.content, consent: 'Concordo 😀 — ação' } })).toBe(true);
  });

  it('refuses items', () => {
    expect(valid({ items: [{ id: 'item000001' }] })).toBe(false);
  });
});

describe('mailing list app', () => {
  it('is a hosted app whose section is a newsletter', () => {
    expect(APP_IDS).toContain('mailing_list');
    expect(APP_SECTION_TYPES.mailing_list).toBe('newsletter');
    expect(mailingListConfigSchema.safeParse({ sectionId: HOST }).success).toBe(true);
    expect(mailingListConfigSchema.safeParse({ sectionId: HOST, extra: 1 }).success).toBe(false);
  });

  it('refuses a site whose app points at a section that is not a newsletter', () => {
    const result = siteSchema.safeParse({ ...base, apps: hostedBy(other.id) });

    expect(result.success).toBe(false);
  });

  it('refuses a site whose app points at a section that does not exist', () => {
    expect(siteSchema.safeParse({ ...base, apps: hostedBy('missingsec1') }).success).toBe(false);
  });

  it('hosts the section only while the app is on and points at it', () => {
    expect(hostsSection(hostedBy(HOST), 'mailing_list', HOST)).toBe(true);
    expect(hostsSection(hostedBy(HOST, false), 'mailing_list', HOST)).toBe(false);
    expect(hostsSection(hostedBy('another0001'), 'mailing_list', HOST)).toBe(false);
    expect(hostsSection({}, 'mailing_list', HOST)).toBe(false);
  });

  it('needs the visitor check while it is on', () => {
    expect(siteNeedsVisitorCheck(hostedBy(HOST))).toBe(true);
    expect(siteNeedsVisitorCheck(hostedBy(HOST, false))).toBe(false);
  });
});

describe('a newsletter section nobody hosts', () => {
  it('is dead without the app, with the app off or on another section', () => {
    expect(isDeadAppSection({}, section)).toBe(true);
    expect(isDeadAppSection(hostedBy(HOST, false), section)).toBe(true);
    expect(isDeadAppSection(hostedBy('another0001'), section)).toBe(true);
    expect(isDeadAppSection(hostedBy(HOST), section)).toBe(false);
    expect(isDeadAppSection({}, other)).toBe(false);
  });

  it('counts as published only when hosted and not hidden', () => {
    const site = draft(hostedBy(HOST));

    expect(isPublishedSection(site, section)).toBe(true);
    expect(isPublishedSection(site, { ...section, hidden: true })).toBe(false);
    expect(isPublishedSection({ apps: {} }, section)).toBe(false);
  });

  it('is removed at publish with every target that points at it', () => {
    const published = withoutDeadAppSections(draft({}));

    expect(published.sections.map((entry) => entry.id)).not.toContain(HOST);
    expect(published.nav.button.targetSectionId).toBeUndefined();
    expect(published.nav.links.map((link) => link.text)).toEqual(['Home']);
    const free = published.sections[0]?.free;
    expect(free).toEqual([]);
  });

  it('is removed together with the settings of an app that is off, and the draft stays', () => {
    const off = draft(hostedBy(HOST, false));

    const published = withoutDeadAppSections(off);

    expect(published.apps.mailing_list).toBeUndefined();
    expect(published.sections.map((entry) => entry.id)).not.toContain(HOST);
    expect(off.sections.map((entry) => entry.id)).toContain(HOST);
    expect(off.apps.mailing_list?.enabled).toBe(false);
  });

  it('is kept, with its targets, while the app hosts it', () => {
    const on = draft(hostedBy(HOST));

    expect(withoutDeadAppSections(on)).toEqual(on);
  });

  it('is removed from the language pages the same way and from the texts to translate', () => {
    const on = draft(hostedBy(HOST));
    const off = draft({});
    const texts = (site: Site) =>
      collectFields(site, [])
        .filter((entry) => entry.id.startsWith(`s.${HOST}.`))
        .map((entry) => entry.id);

    expect(texts(on)).toEqual([`s.${HOST}.c.title`, `s.${HOST}.c.button`, `s.${HOST}.c.consent`]);
    expect(texts(off)).toEqual([]);
  });

  it('agrees with the publish button: a page of one newsletter section is visible only when hosted', () => {
    const only = (apps: Site['apps']) =>
      siteSchema.parse({
        ...base,
        sections: [section],
        nav: { ...base.nav, button: { text: 'Join' }, links: [] },
        apps,
      });

    expect(hasVisibleSection(only(hostedBy(HOST)))).toBe(true);
    expect(hasVisibleSection(withoutDeadAppSections(only(hostedBy(HOST))))).toBe(true);
    expect(hasVisibleSection(only({}))).toBe(false);
    expect(hasVisibleSection(withoutDeadAppSections(only({})))).toBe(false);
  });
});

describe('the sign-up request', () => {
  const request = (patch: object = {}) => ({
    requestId: 'request-0000000001',
    form: consentVersion('text'),
    lang: 'pt-BR',
    email: 'ana@example.test',
    consent: true,
    turnstile: 'token',
    ...patch,
  });

  it('takes a complete request', () => {
    expect(newsletterRequestSchema.safeParse(request()).success).toBe(true);
  });

  it.each([
    ['consent false', { consent: false }],
    ['no consent', { consent: undefined }],
    ['an unknown field', { siteId: 'x' }],
    ['no language', { lang: undefined }],
    ['a language outside the list', { lang: 'xx' }],
    ['an empty token', { turnstile: '' }],
    ['a short request id', { requestId: 'short' }],
    ['a request id with a space', { requestId: 'request 0000000001' }],
    ['a version in upper case', { form: 'ABCDEF0123456789' }],
    ['an e-mail input above 512 characters', { email: 'a'.repeat(513) }],
  ])('refuses %s', (_label, patch) => {
    expect(newsletterRequestSchema.safeParse(request(patch)).success).toBe(false);
  });

  it('answers with a closed set of codes that the interface can translate', () => {
    expect(newsletterAnswerSchema.safeParse({ ok: true }).success).toBe(true);
    for (const code of NEWSLETTER_ERRORS) {
      expect(newsletterAnswerSchema.safeParse({ error: code }).success).toBe(true);
    }
    expect(newsletterAnswerSchema.safeParse({ error: 'other' }).success).toBe(false);
  });
});

describe('the e-mail of a sign-up', () => {
  it.each([
    ['  Ana@Example.TEST ', 'ana@example.test'],
    ['a+tag@example.test', 'a+tag@example.test'],
    ['A.B-C_d@sub.example.test', 'a.b-c_d@sub.example.test'],
  ])('trims and lowers %s', (raw, expected) => {
    expect(newsletterEmailSchema.parse(raw)).toBe(expected);
  });

  it.each([
    'ana@',
    'ana',
    '',
    '   ',
    'a na@example.test',
    'âna@example.test',
    'ana😀@example.test',
    'ana@example\u212A.test',
    'ana@example.test\nbcc@example.test',
    'ana..b@example.test',
  ])('refuses %j', (raw) => {
    expect(newsletterEmailSchema.safeParse(raw).success).toBe(false);
  });

  it('takes 254 characters and refuses 255', () => {
    const edge = `${'a'.repeat(254 - '@example.test'.length)}@example.test`;

    expect(newsletterEmailSchema.safeParse(edge).success).toBe(true);
    expect(newsletterEmailSchema.safeParse(`a${edge}`).success).toBe(false);
  });
});

describe('the version of a consent text', () => {
  it('is 16 hexadecimal characters that change with any change of the text', () => {
    expect(consentVersion('I agree')).toMatch(/^[0-9a-f]{16}$/);
    expect(consentVersion('I agree')).toBe(consentVersion('I agree'));
    expect(consentVersion('I agree')).not.toBe(consentVersion('I agree.'));
    expect(consentVersion('I agree')).not.toBe(consentVersion('i agree'));
  });

  it('does not depend on how an accent is composed', () => {
    expect(consentVersion('ação')).toBe(consentVersion('ação'.normalize('NFD')));
  });

  it('works for emoji and for the longest text', () => {
    expect(consentVersion('😀')).toMatch(/^[0-9a-f]{16}$/);
    expect(consentVersion('x'.repeat(LIMITS.newsletterConsent))).toMatch(/^[0-9a-f]{16}$/);
  });
});

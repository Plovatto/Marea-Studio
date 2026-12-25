import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import {
  HOSTED_APP_IDS,
  isPublishedSection,
  LIMITS,
  siteNeedsVisitorCheck,
  siteSchema,
  testimonialFieldsSchema,
  testimonialItemId,
  testimonialRequestSchema,
  TESTIMONIAL_MOVES,
  TESTIMONIAL_STATUSES,
  withoutDeadAppSections,
  type Site,
} from '../src/index.ts';

const HOST = 'testimsec1';

const request = (patch: object = {}) => ({
  requestId: 'request-0000000001',
  form: '0123456789abcdef',
  lang: 'en',
  author: 'Ana',
  role: '',
  text: 'Great service',
  showName: true,
  turnstile: 'token',
  ...patch,
});

const withApp = (patch: Partial<Site['apps']> = {}, edit: (section: object) => object = (s) => s) =>
  siteSchema.parse({
    ...example,
    sections: example.sections
      .filter((section) => section.type !== 'newsletter' && section.type !== 'booking')
      .map((section) => (section.id === HOST ? edit(section) : section)),
    apps: {
      contact_form: { enabled: true, config: { sectionId: 'contactsec01', notify: true } },
      testimonial_requests: { enabled: true, config: { sectionId: HOST } },
      ...patch,
    },
  });

describe('the testimonial request', () => {
  it('takes a complete request and refuses an unknown key', () => {
    expect(testimonialRequestSchema.safeParse(request()).success).toBe(true);
    expect(testimonialRequestSchema.safeParse(request({ extra: 1 })).success).toBe(false);
  });

  it.each([
    ['a missing permission choice', { showName: undefined }],
    ['a permission that is not a boolean', { showName: 'yes' }],
    ['a language that is not on the list', { lang: 'xx' }],
    ['a version of the wrong size', { form: 'abc' }],
    ['a name above the raw bound', { author: 'a'.repeat(LIMITS.signature * 2 + 1) }],
    ['a text above the raw bound', { text: 'a'.repeat(LIMITS.text * 2 + 1) }],
    ['a short request id', { requestId: 'short' }],
  ])('refuses %s', (_label, patch) => {
    expect(testimonialRequestSchema.safeParse(request(patch)).success).toBe(false);
  });

  it('keeps the same limits as the section item: 80, 80 and 600 characters', () => {
    const fields = (author: number, role: number, text: number) =>
      testimonialFieldsSchema.safeParse({
        author: 'ç'.repeat(author),
        role: 'ç'.repeat(role),
        text: '😀'.repeat(text),
      }).success;

    expect(fields(80, 80, 600)).toBe(true);
    expect(fields(81, 0, 1)).toBe(false);
    expect(fields(1, 81, 1)).toBe(false);
    expect(fields(1, 0, 601)).toBe(false);
    expect(fields(0, 0, 1)).toBe(false);
    expect(fields(1, 0, 0)).toBe(false);
  });

  it('allows only the three moves of the state machine', () => {
    expect(TESTIMONIAL_STATUSES).toEqual(['pending', 'approved', 'refused']);
    expect([...TESTIMONIAL_MOVES]).toEqual([
      'pending>approved',
      'pending>refused',
      'approved>refused',
    ]);
  });
});

describe('the id of a copied testimonial', () => {
  const first = '01890000-0000-7000-8000-00000000abcd';

  it('fits the id of a section item and is the same each time', () => {
    const item = testimonialItemId(first);

    expect(item).toMatch(/^[a-z0-9]{10,24}$/);
    expect(testimonialItemId(first)).toBe(item);
  });

  it('differs between two submissions', () => {
    expect(testimonialItemId(first)).not.toBe(
      testimonialItemId('01890000-0000-7000-8000-00000000abce'),
    );
  });
});

describe('the app on the testimonials section', () => {
  it('is a hosted app of a section that also works without it', () => {
    expect(HOSTED_APP_IDS).toContain('testimonial_requests');
    expect(siteSchema.safeParse({ ...example, apps: {} }).success).toBe(true);
  });

  it('refuses a host that is not a testimonials section', () => {
    const other = example.sections.find((section) => section.type !== 'testimonials');

    const parsed = siteSchema.safeParse({
      ...example,
      apps: { testimonial_requests: { enabled: true, config: { sectionId: other?.id } } },
    });

    expect(parsed.success).toBe(false);
  });

  it('asks for the visitor check only while the app is on', () => {
    const contact = { enabled: false, config: { sectionId: 'contactsec01', notify: true } };
    const testimonials = (enabled: boolean) => ({
      contact_form: contact,
      testimonial_requests: { enabled, config: { sectionId: HOST } },
    });

    expect(siteNeedsVisitorCheck(withApp(testimonials(true)).apps)).toBe(true);
    expect(siteNeedsVisitorCheck(withApp(testimonials(false)).apps)).toBe(false);
  });
});

describe('publishing a testimonials section with the app', () => {
  const published = (site: Site) => withoutDeadAppSections(site);

  it('keeps a live form: app on, section shown and items shown', () => {
    const site = withApp();

    expect(published(site)).toBe(site);
  });

  it.each([
    [
      'the app is off',
      () => withApp({ testimonial_requests: { enabled: false, config: { sectionId: HOST } } }),
    ],
    ['the section is hidden', () => withApp({}, (s) => ({ ...s, hidden: true }))],
    ['the items are hidden', () => withApp({}, (s) => ({ ...s, hide: { itens: true } }))],
  ])('drops the app entry and keeps the section when %s', (_label, make) => {
    const site = make();

    const result = published(site);

    expect(result.apps.testimonial_requests).toBeUndefined();
    expect(result.sections.map((section) => section.id)).toEqual(
      site.sections.map((section) => section.id),
    );
    expect(result.sections.find((section) => section.id === HOST)).toBeDefined();
  });

  it('still counts the manual section as published without the app', () => {
    const site = withApp({ testimonial_requests: { enabled: false, config: { sectionId: HOST } } });
    const section = site.sections.find((entry) => entry.id === HOST);

    expect(section && isPublishedSection(site, section)).toBe(true);
    expect(published(site).sections.find((entry) => entry.id === HOST)).toEqual(section);
  });

  it('keeps the nav, the buttons and the free elements as they are', () => {
    const site = withApp({ testimonial_requests: { enabled: false, config: { sectionId: HOST } } });

    const result = published(site);

    expect(result.nav).toEqual(site.nav);
    expect(result.sections.map((section) => section.free)).toEqual(
      site.sections.map((section) => section.free),
    );
  });
});

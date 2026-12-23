import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import {
  acceptAnswer,
  collectFields,
  directionsLink,
  languagePage,
  LIMITS,
  locationConfigSchema,
  phoneLink,
  presetAnimation,
  sectionSchema,
  siteSchema,
  sourceHashOf,
  type LocationConfig,
} from '../src/index.ts';
import { englishOf } from './translation-fixture.ts';

const base = siteSchema.parse(example);

const HOST = 'locationsec1';

const faq = base.sections.find((section) => section.type === 'faq');
if (!faq) throw new Error('fixture');

const mapSection = (patch: object = {}) =>
  sectionSchema.parse({
    ...faq,
    id: HOST,
    type: 'map',
    content: { title: 'Where to find us' },
    items: [],
    hide: {},
    offsets: {},
    animation: presetAnimation('map', 'padrao'),
    ...patch,
  });

const config = (patch: Partial<LocationConfig> = {}): LocationConfig => ({
  sectionId: HOST,
  address: 'Rua das Flores, 100 - São Paulo',
  hours: 'Seg a sex, 9h às 18h\nSáb, 9h às 13h',
  phone: '(11) 91234-5678',
  ...patch,
});

const withLocation = (patch: Partial<LocationConfig> = {}, enabled = true, sections = true) => ({
  ...base,
  sections: sections ? [...base.sections, mapSection()] : base.sections,
  apps: { location: { enabled, config: config(patch) } },
});

const accepted = (value: unknown) => siteSchema.safeParse(value).success;

describe('map section', () => {
  it('has one look, no items and the heading parts', () => {
    expect(sectionSchema.safeParse(mapSection()).success).toBe(true);
    expect(sectionSchema.safeParse({ ...mapSection(), variant: 'cards' }).success).toBe(false);
    expect(
      sectionSchema.safeParse({ ...mapSection(), items: [{ id: 'itemone001' }] }).success,
    ).toBe(false);
    expect(
      sectionSchema.safeParse({ ...mapSection(), content: { title: 'x', address: 'y' } }).success,
    ).toBe(false);
  });
});

describe('location app in the site', () => {
  it('accepts it on and off with the config kept', () => {
    expect(accepted(withLocation())).toBe(true);
    expect(accepted(withLocation({}, false))).toBe(true);
  });

  it('accepts a config with nothing filled in yet', () => {
    expect(accepted(withLocation({ address: '', hours: '', phone: '' }))).toBe(true);
  });

  it('needs the host section to exist and to be a map section', () => {
    expect(accepted(withLocation({}, true, false))).toBe(false);
    expect(accepted(withLocation({ sectionId: base.sections[0]?.id ?? '' }))).toBe(false);
  });

  it.each([
    ['address too long', { address: 'a'.repeat(LIMITS.locationAddress + 1) }],
    ['address with a line break', { address: 'Rua A\nRua B' }],
    ['hours too long', { hours: 'h'.repeat(LIMITS.locationHours + 1) }],
    ['hours over the line limit', { hours: Array.from({ length: 8 }, () => 'x').join('\n') }],
    ['phone with letters', { phone: '11 91234-ABCD' }],
    ['phone too short', { phone: '123456' }],
    ['phone too long', { phone: '1234567890123456' }],
    ['phone with a scheme', { phone: 'tel:1191234567' }],
    ['phone with a script', { phone: 'javascript:alert(1)' }],
    ['phone with a plus in the middle', { phone: '55+11912345678' }],
    ['phone as a number', { phone: 11912345678 }],
    ['unknown field', { mapUrl: 'https://example.com' }],
  ])('refuses %s', (_name, patch) => {
    expect(accepted(withLocation(patch as Partial<LocationConfig>))).toBe(false);
  });

  it('keeps the limits at their edge, with emoji and accents', () => {
    const address = `${'😀'.repeat(LIMITS.locationAddress - 5)}São 1`;
    const hours = Array.from({ length: 7 }, (_, index) => `Dia ${String(index)}: 9h às 18h`).join(
      '\n',
    );

    expect(accepted(withLocation({ address }))).toBe(true);
    expect(accepted(withLocation({ address: `${address}xx` }))).toBe(false);
    expect(accepted(withLocation({ hours }))).toBe(true);
    expect(accepted(withLocation({ phone: '+55 (11) 91234-5678' }))).toBe(true);
    expect(accepted(withLocation({ phone: '12345678' }))).toBe(true);
    expect(accepted(withLocation({ phone: '123456789012345' }))).toBe(true);
  });

  it('trims the texts it keeps', () => {
    const parsed = locationConfigSchema.parse(
      config({ address: '  Rua A  ', phone: ' 11912345678 ' }),
    );

    expect(parsed.address).toBe('Rua A');
    expect(parsed.phone).toBe('11912345678');
  });
});

describe('directionsLink', () => {
  it('builds the fixed Google Maps search URL with the encoded address', () => {
    expect(directionsLink('Rua das Flores, 100 - São Paulo')).toBe(
      'https://www.google.com/maps/search/?api=1&query=Rua%20das%20Flores%2C%20100%20-%20S%C3%A3o%20Paulo',
    );
  });

  it('encodes every character that could end the parameter or the URL', () => {
    const link = directionsLink('a&b=c#d?e/f"<script>') ?? '';

    expect(link).toBe(
      'https://www.google.com/maps/search/?api=1&query=a%26b%3Dc%23d%3Fe%2Ff%22%3Cscript%3E',
    );
    const url = URL.parse(link);
    expect(url?.host).toBe('www.google.com');
    expect(url?.searchParams.get('query')).toBe('a&b=c#d?e/f"<script>');
  });

  it('has no link without an address', () => {
    expect(directionsLink('')).toBeUndefined();
  });

  it('has no link when the encoded address would pass the URL limit of Maps', () => {
    const emoji = '😀'.repeat(LIMITS.locationAddress);
    const edge = 'a'.repeat(LIMITS.locationAddress);

    expect(locationConfigSchema.safeParse({ ...config(), address: emoji }).success).toBe(true);
    expect(directionsLink(emoji)).toBeUndefined();
    expect(directionsLink(edge)?.length).toBeLessThanOrEqual(LIMITS.directionsUrl);
    expect(directionsLink('😀'.repeat(166))?.length).toBeLessThanOrEqual(LIMITS.directionsUrl);
    expect(directionsLink('😀'.repeat(167))).toBeUndefined();
  });
});

describe('phoneLink', () => {
  it('builds tel: from the digits, keeping a leading plus', () => {
    expect(phoneLink('(11) 91234-5678')).toBe('tel:11912345678');
    expect(phoneLink('+55 (11) 91234-5678')).toBe('tel:+5511912345678');
    expect(phoneLink('11.9123.4567')).toBe('tel:1191234567');
  });

  it('has no link for an empty, short or hostile value', () => {
    expect(phoneLink('')).toBeUndefined();
    expect(phoneLink('1234')).toBeUndefined();
    expect(phoneLink('javascript:alert(1)')).toBeUndefined();
    expect(phoneLink('11 9123;ext=1')).toBeUndefined();
  });
});

describe('location texts in the translation core', () => {
  const site = englishOf(siteSchema.parse(withLocation()), withLocation().apps);
  const entry = (source: string, text: string) => ({
    text,
    sourceHash: sourceHashOf(source),
    status: 'translated' as const,
  });
  const appFields = (target: typeof site) =>
    collectFields(target, []).filter((field) => field.id.startsWith('apps.'));

  it('collects only the hours, with its limit, and never the address or the phone', () => {
    expect(appFields(site).map((field) => [field.id, field.kind, field.max])).toEqual([
      ['apps.location.config.hours', 'paragraph', LIMITS.locationHours],
    ]);
    expect(collectFields(site, []).some((field) => field.text.includes('Rua das Flores'))).toBe(
      false,
    );
  });

  it('collects nothing while the app is off or the hours are empty', () => {
    const off = siteSchema.parse({
      ...site,
      apps: { ...site.apps, location: { enabled: false, config: config() } },
    });
    const empty = siteSchema.parse({
      ...site,
      apps: { ...site.apps, location: { enabled: true, config: config({ hours: '' }) } },
    });

    expect(appFields(off)).toEqual([]);
    expect(appFields(empty)).toEqual([]);
  });

  it('writes the translated hours into the language page and keeps address and phone', () => {
    const translated = siteSchema.parse({
      ...site,
      translations: {
        en: {
          'apps.location.config.hours': entry(config().hours, 'Mon to Fri, 9am to 6pm'),
        },
      },
    });

    const english = languagePage(translated, 'en');

    expect(english.apps.location?.config).toEqual(config({ hours: 'Mon to Fri, 9am to 6pm' }));
  });

  it('refuses translated hours over the limit', () => {
    const fields = appFields(site);
    const answer = (text: string) =>
      acceptAnswer(fields, JSON.stringify({ 'apps.location.config.hours': text }), []);

    expect(answer('x'.repeat(LIMITS.locationHours))?.rejected).toEqual([]);
    expect(answer('x'.repeat(LIMITS.locationHours + 1))?.rejected).toEqual([
      'apps.location.config.hours',
    ]);
  });
});

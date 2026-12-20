import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import { migrate, SiteError } from '../migrations/index.ts';
import {
  imageKeysIn,
  LIMITS,
  MARE_POINTERS,
  MARE_PRESETS,
  MARE_RANGES,
  MARE_STYLES,
  MOVABLE_PARTS,
  siteRulesHold,
  siteSchema,
  type Site,
} from '../src/index.ts';

const REMOVE = Symbol('remove');

function set(target: unknown, path: string, value: unknown): void {
  const keys = path.split('.');
  const last = keys.pop() ?? '';
  const parent = keys.reduce((node, key) => (node as Record<string, unknown>)[key], target);
  if (value === REMOVE) Reflect.deleteProperty(parent as object, last);
  else (parent as Record<string, unknown>)[last] = value;
}

function siteWith(...changes: [string, unknown][]) {
  const site: unknown = structuredClone(example);
  for (const [path, value] of changes) set(site, path, value);
  return site;
}

const accepts = (...changes: [string, unknown][]) =>
  siteSchema.safeParse(siteWith(...changes)).success;

const HERO = 'sections.0';
const BENEFITS = 'sections.1';
const STEPS = 'sections.2';
const PRICING = 'sections.3';
const FAQ = 'sections.4';
const CTA = 'sections.5';

const emoji = String.fromCodePoint(0x1f30a);
const items = <T extends { id: string }>(count: number, item: T) =>
  Array.from({ length: count }, (_, index) => ({
    ...item,
    id: `n${String(index).padStart(10, '0')}`,
  }));
const card = { id: '', title: 'a', text: '' };
const faqItem = { id: '', question: 'a', answer: 'b' };
const planItem = { ...example.sections[3]?.items[1], id: '' };
const heroSection = example.sections[0];

function errorCode(input: unknown) {
  try {
    migrate(input);
  } catch (error) {
    if (error instanceof SiteError) return error.code;
    throw error;
  }
  return 'OK';
}

describe('example site', () => {
  it('parses unchanged', () => {
    expect(migrate(structuredClone(example))).toEqual(example);
  });

  it('accepts a site without sections or links', () => {
    expect(
      accepts(['sections', []], ['nav.links', []], ['nav.button.targetSectionId', REMOVE]),
    ).toBe(true);
  });
});

describe('text rules', () => {
  const ranges: [string, number, number][] = [
    ['meta.title', 1, 70],
    ['meta.description', 0, 160],
    ['nav.brand', 1, 40],
    ['nav.button.text', 1, 30],
    ['nav.links.0.text', 1, 30],
    ['nav.announcement.text', 0, 120],
    [`${HERO}.name`, 1, 40],
    [`${HERO}.content.title`, 0, 120],
    [`${HERO}.content.eyebrow`, 0, 120],
    [`${HERO}.content.subtitle`, 0, 600],
    [`${HERO}.content.cta`, 0, 30],
    [`${HERO}.content.cta2`, 0, 30],
    [`${CTA}.content.placeholder`, 0, 120],
    [`${CTA}.content.button`, 0, 30],
    [`${BENEFITS}.items.0.title`, 1, 120],
    [`${BENEFITS}.items.0.text`, 0, 600],
    [`${PRICING}.items.0.name`, 1, 40],
    [`${PRICING}.items.0.features.0`, 1, 80],
    [`${FAQ}.items.0.question`, 1, 160],
    [`${FAQ}.items.0.answer`, 1, 1000],
    ['i18n.overrides.en.Encomendar', 1, 2000],
  ];

  it.each(ranges)('keeps %s between %i and %i characters', (path, min, max) => {
    expect(accepts([path, 'a'.repeat(max)])).toBe(true);
    expect(accepts([path, emoji.repeat(max)])).toBe(true);
    expect(accepts([path, 'a'.repeat(max + 1)])).toBe(false);
    expect(accepts([path, ''])).toBe(min === 0);
    expect(accepts([path, '   '])).toBe(min === 0);
    expect(accepts([path, 5])).toBe(false);
  });

  it('trims and normalizes to NFC', () => {
    const decomposed = `  Cafe${String.fromCharCode(0x301)}  `;
    const parsed = siteSchema.parse(siteWith(['meta.title', decomposed]));
    expect(parsed.meta.title).toBe(`Caf${String.fromCharCode(0xe9)}`);
  });

  it.each([0, 9, 10, 13, 127, 0x2028, 0x2029, 0xd800])(
    'rejects character %i in a single line',
    (code) => {
      expect(accepts(['meta.title', `a${String.fromCharCode(code)}b`])).toBe(false);
    },
  );

  it('allows only the line break in a paragraph', () => {
    const path = `${FAQ}.items.0.answer`;
    expect(accepts([path, `a${String.fromCharCode(10)}b`])).toBe(true);
    expect(accepts([path, `a${String.fromCharCode(9)}b`])).toBe(false);
  });

  it('keeps markup as plain text', () => {
    const parsed = siteSchema.parse(siteWith(['meta.title', '<script>']));
    expect(parsed.meta.title).toBe('<script>');
  });
});

describe('closed sets', () => {
  const fields: string[] = [
    'schemaVersion',
    'theme.fontHeading',
    'theme.fontBody',
    'theme.headingWeight',
    'theme.titleSize',
    'theme.titleCase',
    'theme.radius',
    'theme.button',
    'theme.card',
    'theme.buttonSize',
    'nav.layout',
    'nav.style',
    'nav.size',
    'nav.linkStyle',
    'nav.mobile',
    'nav.social.0.network',
    'nav.logo.type',
    'nav.logo.icon',
    'nav.logo.size',
    'nav.logo.font',
    `${HERO}.type`,
    `${HERO}.showOn`,
    `${HERO}.variant`,
    `${HERO}.padding`,
    `${HERO}.align`,
    `${HERO}.divider`,
    `${HERO}.background.type`,
    `${PRICING}.background.angle`,
    `${PRICING}.items.0.price.type`,
    `${PRICING}.items.0.price.currency`,
    `${PRICING}.items.0.period`,
    'i18n.main',
    'i18n.enabled.1',
    'i18n.switcher',
  ];

  it.each(fields)('rejects an unknown value in %s', (path) => {
    expect(accepts([path, 'custom:abc'])).toBe(false);
  });

  it.each(['mare', 'imagem'])('rejects a %s background without its fields', (type) => {
    expect(accepts([`${HERO}.background`, { type }])).toBe(false);
  });

  it('rejects a variant of another section type', () => {
    expect(accepts([`${STEPS}.variant`, 'cards'])).toBe(false);
  });
});

describe('unknown keys and wrong shapes', () => {
  const objects: string[] = [
    'meta',
    'theme',
    'nav',
    'nav.button',
    'nav.links.0',
    'nav.social.0',
    'nav.logo',
    'nav.announcement',
    HERO,
    `${HERO}.content`,
    `${HERO}.hide`,
    `${HERO}.offsets`,
    `${HERO}.partStyles`,
    `${HERO}.animation`,
    `${HERO}.background`,
    `${BENEFITS}.items.0`,
    `${PRICING}.items.0`,
    `${PRICING}.items.0.price`,
    `${FAQ}.items.0`,
    'apps',
    'i18n',
    'customStyles',
  ];

  it.each(objects)('rejects an extra key in %s', (path) => {
    expect(accepts([`${path}.extra`, 'x'])).toBe(false);
  });

  it('rejects an extra key at the root', () => {
    expect(accepts(['extra', 'x'])).toBe(false);
  });

  const booleans: string[] = [
    'theme.buttonUpper',
    'theme.buttonArrow',
    'nav.showButton',
    'nav.sticky',
    'nav.hideOnScroll',
    'nav.announcement.on',
    'nav.announcement.closable',
    'nav.announcement.marquee',
    `${HERO}.hidden`,
    `${PRICING}.items.0.highlighted`,
    'i18n.autoDetect',
  ];

  it.each(booleans)('requires a boolean in %s', (path) => {
    expect(accepts([path, 'true'])).toBe(false);
  });

  it.each(['meta.title', 'theme.accent', 'nav.logo', `${HERO}.background`, 'i18n.enabled'])(
    'requires %s',
    (path) => {
      expect(accepts([path, REMOVE])).toBe(false);
    },
  );

  it('hides only parts of the section type', () => {
    expect(accepts([`${HERO}.hide.midia`, true])).toBe(true);
    expect(accepts([`${CTA}.hide.midia`, true])).toBe(false);
  });

  it.each(['customStyles.buttons', 'customStyles.cards', `${CTA}.items`])(
    'accepts only an empty %s',
    (path) => {
      expect(accepts([path, [{ id: 'free000001' }]])).toBe(false);
    },
  );
});

describe('colors, numbers and images', () => {
  it('stores colors in uppercase', () => {
    expect(siteSchema.parse(siteWith(['theme.accent', '#abcdef'])).theme.accent).toBe('#ABCDEF');
  });

  it.each(['#abc', 'abcdef', '#abcdeg', '#abcdef00', 'red', 'url(x)'])(
    'rejects the color %s',
    (value) => {
      expect(accepts(['theme.pageBg', value])).toBe(false);
    },
  );

  it.each<[string, number]>([
    ['theme.energy', 100],
    [`${PRICING}.items.0.price.amount_minor`, 100_000_000],
  ])('keeps %s an integer from 0 to %i', (path, max) => {
    expect(accepts([path, 0])).toBe(true);
    expect(accepts([path, max])).toBe(true);
    expect(accepts([path, max + 1])).toBe(false);
    expect(accepts([path, -1])).toBe(false);
    expect(accepts([path, 1.5])).toBe(false);
  });

  const key = 'sites/0190a1b2-0000-7000-8000-000000000000/img/abcdefghij.webp';

  it.each(['meta.ogImage', 'meta.favicon'])('takes only an image key in %s', (path) => {
    expect(accepts([path, key])).toBe(true);
    expect(accepts([path, key.replace('webp', 'svg')])).toBe(false);
    expect(accepts([path, 'https://example.com/a.png'])).toBe(false);
    expect(accepts([path, key.replace('img', '..')])).toBe(false);
  });

  it('ties the logo icon and image to the logo type', () => {
    expect(accepts(['nav.logo.icon', REMOVE])).toBe(false);
    expect(accepts(['nav.logo.type', 'texto'])).toBe(false);
    expect(accepts(['nav.logo.type', 'texto'], ['nav.logo.icon', REMOVE])).toBe(true);
    expect(accepts(['nav.logo.type', 'imagem'], ['nav.logo.icon', REMOVE])).toBe(false);
    expect(
      accepts(['nav.logo.type', 'imagem'], ['nav.logo.icon', REMOVE], ['nav.logo.imageKey', key]),
    ).toBe(true);
    expect(accepts(['nav.logo.imageKey', key])).toBe(false);
  });

  it('requires a text for an active announcement', () => {
    expect(accepts(['nav.announcement.on', true])).toBe(false);
    expect(accepts(['nav.announcement.on', true], ['nav.announcement.text', 'Oi'])).toBe(true);
  });
});

describe('social links', () => {
  it.each([
    'https://instagram.com/a'.replace('https', 'http'),
    'https://instagram.com.evil.example/a',
    'https://evil.example/instagram.com',
    'https://user@instagram.com/a',
    'https://instagram.com:8443/a',
    'javascript:alert(1)',
    'instagram.com/a',
  ])('rejects %s', (url) => {
    expect(accepts(['nav.social.0.url', url])).toBe(false);
  });

  it('rejects a repeated network and a too long address', () => {
    const link = { network: 'instagram', url: 'https://instagram.com/a' };
    expect(accepts(['nav.social', [link, link]])).toBe(false);
    expect(accepts(['nav.social.0.url', `https://instagram.com/${'a'.repeat(200)}`])).toBe(false);
  });
});

describe('lists and references', () => {
  const lists: [string, number, number, { id: string }][] = [
    [`${BENEFITS}.items`, 1, 12, card],
    [`${STEPS}.items`, 1, 8, card],
    [`${PRICING}.items`, 1, 4, planItem],
    [`${FAQ}.items`, 1, 20, faqItem],
  ];

  it.each(lists)('keeps %s between %i and %i entries', (path, min, max, item) => {
    const unlinked: [string, unknown] = ['nav.links', []];
    expect(accepts(unlinked, [path, items(min, item)])).toBe(true);
    expect(accepts(unlinked, [path, items(max, item)])).toBe(true);
    expect(accepts(unlinked, [path, items(min - 1, item)])).toBe(false);
    expect(accepts(unlinked, [path, items(max + 1, item)])).toBe(false);
  });

  it('allows 30 sections and not 31', () => {
    const unlinked: [string, unknown][] = [
      ['nav.links', []],
      ['nav.button.targetSectionId', REMOVE],
    ];
    const hero = heroSection as { id: string };
    expect(accepts(...unlinked, ['sections', items(30, hero)])).toBe(true);
    expect(accepts(...unlinked, ['sections', items(31, hero)])).toBe(false);
  });

  it('limits links and plan features', () => {
    const link = { text: 'a' };
    expect(accepts(['nav.links', Array.from({ length: 6 }, () => link)])).toBe(true);
    expect(accepts(['nav.links', Array.from({ length: 7 }, () => link)])).toBe(false);
    const feature = `${PRICING}.items.0.features`;
    expect(accepts([feature, Array.from({ length: 12 }, () => 'a')])).toBe(true);
    expect(accepts([feature, Array.from({ length: 13 }, () => 'a')])).toBe(false);
  });

  it.each(['short', 'A'.repeat(10), 'a'.repeat(25), 'hero-00001'])('rejects the id %s', (value) => {
    expect(accepts([`${HERO}.id`, value])).toBe(false);
  });

  it('rejects repeated ids', () => {
    expect(accepts([`${HERO}.id`, 'benefits01'])).toBe(false);
    expect(
      accepts([
        `${BENEFITS}.items`,
        [example.sections[1]?.items[0]].flatMap((item) => [item, item]),
      ]),
    ).toBe(false);
  });

  it.each([
    'nav.button.targetSectionId',
    'nav.links.0.targetSectionId',
    `${PRICING}.items.1.button.targetSectionId`,
  ])('rejects a missing section in %s', (path) => {
    expect(accepts([path, 'missing0001'])).toBe(false);
  });

  it('allows one highlighted plan at most', () => {
    expect(accepts([`${PRICING}.items.1.highlighted`, true])).toBe(false);
  });

  it('keeps one currency per pricing section', () => {
    const second = `${PRICING}.items.1.price`;
    const amount = { type: 'amount', amount_minor: 100 };
    expect(accepts([second, { ...amount, currency: 'BRL' }])).toBe(true);
    expect(accepts([second, { ...amount, currency: 'USD' }])).toBe(false);
  });
});

describe('languages', () => {
  it('requires the main language among the enabled ones', () => {
    expect(accepts(['i18n.main', 'fr'])).toBe(false);
  });

  it('rejects an empty or repeated list', () => {
    expect(accepts(['i18n.enabled', []], ['i18n.overrides', {}])).toBe(false);
    expect(accepts(['i18n.enabled', ['pt-BR', 'en', 'en']])).toBe(false);
  });

  it.each(['pt-BR', 'fr', 'xx'])('rejects translations for %s', (language) => {
    expect(accepts(['i18n.overrides', { [language]: { a: 'b' } }])).toBe(false);
  });

  it('limits the translations of a language', () => {
    const entries = (count: number) =>
      Object.fromEntries(Array.from({ length: count }, (_, index) => [`k${String(index)}`, 'v']));
    expect(accepts(['i18n.overrides.en', entries(2000)])).toBe(true);
    expect(accepts(['i18n.overrides.en', entries(2001)])).toBe(false);
  });
});

describe('migrate', () => {
  it.each([0, 2, '1', null])('rejects schema version %s', (version) => {
    expect(errorCode(siteWith(['schemaVersion', version]))).toBe('UNSUPPORTED_VERSION');
  });

  it.each([null, 'site', 1, []])('rejects the document %s', (input) => {
    expect(errorCode(input)).toBe('UNSUPPORTED_VERSION');
  });

  it('rejects a missing version', () => {
    expect(errorCode(siteWith(['schemaVersion', REMOVE]))).toBe('UNSUPPORTED_VERSION');
  });

  it('rejects what cannot be serialized', () => {
    const cycle: Record<string, unknown> = {};
    cycle.self = cycle;
    expect(errorCode(cycle)).toBe('INVALID');
    expect(errorCode(undefined)).toBe('INVALID');
  });

  it('reports an invalid site', () => {
    expect(errorCode(siteWith(['meta.title', '']))).toBe('INVALID');
  });

  it('limits the size in UTF-8 bytes', () => {
    const bytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).byteLength;
    const room = 256 * 1024 - bytes(siteWith(['meta.title', '']));
    const atLimit = siteWith(['meta.title', 'a'.repeat(room)]);
    const overLimit = siteWith(['meta.title', 'a'.repeat(room + 1)]);
    expect(errorCode(atLimit)).toBe('INVALID');
    expect(errorCode(overLimit)).toBe('TOO_LARGE');
    expect(errorCode(siteWith(['meta.title', emoji.repeat(room / 2)]))).toBe('TOO_LARGE');
  });
});

describe('section offsets', () => {
  const at = (value: unknown) => accepts([`${HERO}.offsets`, value]);

  it.each([
    [{}],
    [{ titulo: { x: 0, y: 0 } }],
    [{ titulo: { x: -2000, y: 2000 }, midia: { x: 2000, y: -2000 } }],
  ])('accepts %j', (offsets) => {
    expect(at(offsets)).toBe(true);
  });

  it.each([
    [{ titulo: { x: 2001, y: 0 } }],
    [{ titulo: { x: 0, y: -2001 } }],
    [{ titulo: { x: 1.5, y: 0 } }],
    [{ titulo: { x: '1', y: 0 } }],
    [{ titulo: { x: 0 } }],
    [{ titulo: { x: 0, y: 0, z: 0 } }],
    [{ titulo: null }],
    [{ unknown: { x: 0, y: 0 } }],
    [null],
  ])('rejects %j', (offsets) => {
    expect(at(offsets)).toBe(false);
  });

  it('only takes the parts of the section type', () => {
    const offsets = { midia: { x: 1, y: 1 } };
    expect(accepts([`${CTA}.offsets`, offsets])).toBe(false);
    expect(accepts([`${CTA}.offsets`, { botoes: { x: 1, y: 1 } }])).toBe(true);
  });

  it('accepts an offset for every part the editor can move', () => {
    const all = (parts: readonly string[]) =>
      Object.fromEntries(parts.map((part) => [part, { x: 4, y: -4 }]));
    expect(at(all(MOVABLE_PARTS.hero))).toBe(true);
    expect(accepts([`${CTA}.offsets`, all(MOVABLE_PARTS.cta)])).toBe(true);
  });
});

describe('section backgrounds', () => {
  const at = (value: unknown) => accepts([`${HERO}.background`, value]);
  const GRADIENT = { type: 'degrade', from: '#112233', to: '#AABBCC', angle: 135 };
  const PHOTO = {
    type: 'imagem',
    imageKey: 'sites/0190a1b2-0000-7000-8000-000000000000/img/abcdefghij.webp',
    effect: 'parada',
    overlay: 45,
  };
  const MARE = {
    type: 'mare',
    preset: 'ocean',
    style: 'silk',
    colors: ['#020b2b', '#0a3d91', '#1e7fd6', '#4cc7dd', '#d6fbff'],
    background: '#01061a',
    speed: 0.6,
    scale: 0.95,
    amplitude: 1,
    warp: 0.95,
    sheen: 0.7,
    grain: 0.2,
    tilt: 0.35,
    seed: 2.1,
    pointer: 'lens',
    splash: true,
    parallax: false,
    overlay: 25,
  };
  const MARE_EDGES = Object.entries(MARE_RANGES).flatMap(([key, { min, max }]) => [
    { ...MARE, [key]: min },
    { ...MARE, [key]: max },
  ]);
  const MARE_OUTSIDE = Object.entries(MARE_RANGES).flatMap(([key, { min, max }]) => [
    { ...MARE, [key]: min - 0.01 },
    { ...MARE, [key]: max + 0.01 },
    { ...MARE, [key]: String(min) },
    { ...MARE, [key]: Number.POSITIVE_INFINITY },
    { ...MARE, [key]: Number.NaN },
    { ...MARE, [key]: undefined },
  ]);

  it.each([
    MARE,
    ...MARE_EDGES,
    ...MARE_PRESETS.map((preset) => ({ ...MARE, preset })),
    ...MARE_STYLES.map((style) => ({ ...MARE, style })),
    ...MARE_POINTERS.map((pointer) => ({ ...MARE, pointer })),
    ...[0, 25, 45, 65].map((overlay) => ({ ...MARE, overlay })),
    { ...MARE, splash: false, parallax: true },
    { ...MARE, colors: ['#000000', '#FFFFFF'] },
    { ...MARE, colors: ['#1e4c96', '#0b2846', '#1a3646', '#4e3a1e', '#7d5417', '#94661c'] },
    { type: 'tema' },
    { type: 'cor', color: '#0b0b10' },
    GRADIENT,
    { ...GRADIENT, angle: 'radial' },
    { ...GRADIENT, angle: 90 },
    { ...GRADIENT, angle: 180 },
    ...['pontos', 'grade', 'listras', 'granulado', 'holofote'].map((pattern) => ({
      type: 'efeito',
      pattern,
    })),
    ...['parada', 'zoom', 'paralaxe'].flatMap((effect) =>
      [0, 25, 45, 65].map((overlay) => ({ ...PHOTO, effect, overlay })),
    ),
    { ...PHOTO, imageKey: PHOTO.imageKey.replace('webp', 'png') },
    { ...PHOTO, imageKey: PHOTO.imageKey.replace('webp', 'jpg') },
  ])('accepts %j', (background) => {
    expect(at(background)).toBe(true);
  });

  it.each([
    { type: 'cor' },
    { type: 'cor', color: '#12345' },
    { type: 'cor', color: 'red' },
    { type: 'cor', color: '#GGGGGG' },
    { type: 'cor', color: '#112233', extra: 1 },
    { type: 'tema', color: '#112233' },
    { ...GRADIENT, angle: 45 },
    { ...GRADIENT, angle: '135' },
    { ...GRADIENT, to: undefined },
    { ...GRADIENT, from: 'url(x)' },
    { ...GRADIENT, stops: [] },
    { type: 'efeito' },
    { type: 'efeito', pattern: 'ondas' },
    { type: 'efeito', pattern: 'pontos', color: '#112233' },
    { type: 'efeito', pattern: 'url(x)' },
    { type: 'imagem' },
    { ...PHOTO, imageKey: undefined },
    { ...PHOTO, imageKey: 'https://example.com/a.webp' },
    { ...PHOTO, imageKey: PHOTO.imageKey.replace('webp', 'svg') },
    { ...PHOTO, imageKey: PHOTO.imageKey.replace('img', '..') },
    { ...PHOTO, effect: 'girar' },
    { ...PHOTO, overlay: 30 },
    { ...PHOTO, overlay: '45' },
    { ...PHOTO, overlay: 100 },
    { ...PHOTO, url: 'https://example.com/a.webp' },
    ...MARE_OUTSIDE,
    { ...MARE, preset: 'custom' },
    { ...MARE, style: 'shader' },
    { ...MARE, pointer: 'follow' },
    { ...MARE, overlay: 30 },
    { ...MARE, splash: 'true' },
    { ...MARE, parallax: 1 },
    { ...MARE, colors: ['#000000'] },
    { ...MARE, colors: Array.from({ length: 7 }, () => '#000000') },
    { ...MARE, colors: ['#000000', 'red'] },
    { ...MARE, colors: ['#000000', 'url(x)'] },
    { ...MARE, background: 'transparent' },
    { ...MARE, background: undefined },
    { ...MARE, code: 'void main() {}' },
    { ...MARE, quality: 'high' },
    { ...MARE, imageKey: PHOTO.imageKey },
    { ...MARE, type: 'animado' },
  ])('rejects %j', (background) => {
    expect(at(background)).toBe(false);
  });

  it('takes at most three animated backgrounds per site', () => {
    const animated = (count: number) =>
      Array.from(
        { length: count },
        (_, index) => [`sections.${String(index)}.background`, MARE] as [string, unknown],
      );

    expect(LIMITS.mareSections).toBe(3);
    expect(accepts(...animated(3))).toBe(true);
    expect(accepts(...animated(4))).toBe(false);
    expect(accepts(...animated(6))).toBe(false);
  });

  it('upper-cases the colors of a mare background', () => {
    const parsed = siteSchema.parse(siteWith([`${HERO}.background`, MARE]));
    expect(parsed.sections[0]?.background).toMatchObject({
      colors: ['#020B2B', '#0A3D91', '#1E7FD6', '#4CC7DD', '#D6FBFF'],
      background: '#01061A',
    });
  });

  it('upper-cases a color', () => {
    const parsed = siteSchema.parse(
      siteWith([`${HERO}.background`, { type: 'cor', color: '#0b0b10' }]),
    );
    expect(parsed.sections[0]?.background).toEqual({ type: 'cor', color: '#0B0B10' });
  });
});

describe('image keys in a document', () => {
  it('finds every well-formed key and nothing else', () => {
    const good = 'sites/0190a1b2-0000-7000-8000-000000000000/img/abcdefghij.webp';
    const text = JSON.stringify({
      a: good,
      b: [good.replace('abcdefghij', 'klmnopqrst')],
      c: good.replace('webp', 'svg'),
      d: 'sites/x/img/short.png',
    });

    expect(imageKeysIn(text)).toEqual([good, good.replace('abcdefghij', 'klmnopqrst')]);
    expect(imageKeysIn('{ not json')).toEqual([]);
  });
});

describe('rules across sections', () => {
  const ANIMATED = {
    ...Object.fromEntries(Object.entries(MARE_RANGES).map(([key, range]) => [key, range.max])),
    type: 'mare',
    style: MARE_STYLES[1],
    preset: MARE_PRESETS[1],
    pointer: MARE_POINTERS[1],
    background: '#101010',
    colors: ['#202020', '#F0F0F0'],
    overlay: 45,
    parallax: true,
    splash: false,
  };
  const spot = { x: 0, y: 0, w: 80, rot: 0, z: 0, opacity: 100 };
  const star = (section: number, index: number) => ({
    ...spot,
    id: `star${String(section)}x${String(index).padStart(5, '0')}`,
    kind: 'estrela',
    spin: false,
  });
  const stars = (sections: number, each: number) =>
    Array.from(
      { length: sections },
      (_, section) =>
        [
          `sections.${String(section)}.free`,
          Array.from({ length: each }, (__, index) => star(section, index)),
        ] as [string, unknown],
    );
  const animated = (count: number) =>
    Array.from(
      { length: count },
      (_, index) => [`sections.${String(index)}.background`, ANIMATED] as [string, unknown],
    );
  const button = (target: string): [string, unknown] => [
    `${HERO}.free`,
    [
      {
        ...spot,
        id: 'freebutton01',
        kind: 'botao',
        text: 'Ir',
        size: 'm',
        targetSectionId: target,
      },
    ],
  ];
  const cases: [string, [string, unknown][]][] = [
    ['the example', []],
    ['a repeated section id', [[`${HERO}.id`, 'benefits01']]],
    ['a menu button to a missing section', [['nav.button.targetSectionId', 'missing0001']]],
    ['a menu link to a missing section', [['nav.links.0.targetSectionId', 'missing0001']]],
    [
      'a plan button to a missing section',
      [[`${PRICING}.items.1.button.targetSectionId`, 'missing0001']],
    ],
    ['a free button to an existing section', [button('pricing0001')]],
    ['a free button to a missing section', [button('missing0001')]],
    ['three animated backgrounds', animated(3)],
    ['four animated backgrounds', animated(4)],
    ['60 free elements on the page', stars(5, 12)],
    [
      '61 free elements on the page',
      [
        ...stars(5, 12),
        ...stars(1, 1).map(([, value]) => [`${CTA}.free`, value] as [string, unknown]),
      ],
    ],
    [
      '31 sections',
      [
        ['nav.links', []],
        ['nav.button.targetSectionId', REMOVE],
        ['sections', items(31, heroSection as { id: string })],
      ],
    ],
  ];

  it.each(cases)('agrees with the full check for %s', (_, changes) => {
    expect(siteRulesHold(siteWith(...changes) as Site)).toBe(accepts(...changes));
  });

  it('refuses what breaks a rule across sections', () => {
    const refused = cases.filter(([, changes]) => !siteRulesHold(siteWith(...changes) as Site));
    expect(refused.map(([name]) => name)).toEqual([
      'a repeated section id',
      'a menu button to a missing section',
      'a menu link to a missing section',
      'a plan button to a missing section',
      'a free button to a missing section',
      'four animated backgrounds',
      '61 free elements on the page',
      '31 sections',
    ]);
  });
});

import { MARE_COLORS, MARE_RANGES } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import example from '../../../packages/schema/examples/basic-site.json';
import { translatedPage } from '../app/page/documents.ts';

const LANGUAGES = { main: 'pt-BR', position: 'top', public: ['en'] } as const;

const GOOD_ID = 'abcdefghij';
const GOOD_LOOK = { id: GOOD_ID, name: 'Own', fill: '#112233', text: '#FFFFFF' };
const REFUSED = 'invalid published page';

const MARE = {
  type: 'mare',
  preset: 'silk',
  style: 'silk',
  colors: ['#112233', '#445566'],
  background: '#000000',
  ...Object.fromEntries(Object.entries(MARE_RANGES).map(([key, range]) => [key, range.max])),
  pointer: 'none',
  splash: false,
  parallax: false,
  overlay: 0,
};

const MARE_LOW = {
  ...MARE,
  colors: Array<string>(MARE_COLORS.max).fill('#112233'),
  ...Object.fromEntries(Object.entries(MARE_RANGES).map(([key, range]) => [key, range.min])),
};

const IMAGE = {
  type: 'imagem',
  imageKey: 'sites/abc-123/img/0123456789abcdef01234567.webp',
  effect: 'zoom',
  overlay: 25,
};

const render = (changes: object) =>
  translatedPage(
    JSON.stringify({ ...example, apps: {}, ...changes }),
    'loja.plovatto.dev',
    LANGUAGES,
  );

const withTheme = (theme: object) => ({ theme: { ...example.theme, ...theme } });

type Kind = 'buttons' | 'cards';

const KINDS: Kind[] = ['buttons', 'cards'];

const withLooks = (kind: Kind, looks: unknown[], theme: object = {}) => ({
  customStyles: { ...example.customStyles, [kind]: looks },
  ...withTheme(theme),
});

const dataOf = (html: string): unknown => {
  const match = /<script type="application\/json" id="site-data">(.*?)<\/script>/s.exec(html);
  return JSON.parse(match?.[1] ?? 'null');
};

const looksOf = (html: string, kind: Kind) =>
  (dataOf(html) as { customStyles: Record<Kind, unknown[]> }).customStyles[kind];

describe('language page values', () => {
  it('renders a page whose colors, ids and styles are well formed', () => {
    const html = render(withLooks('buttons', [GOOD_LOOK], { customButton: GOOD_ID }));

    expect(looksOf(html, 'buttons')).toEqual([GOOD_LOOK]);
  });

  it.each([
    ['not a hex', 'red'],
    ['a color with a quote', '#12345"'],
    ['a short hex', '#FFF'],
    ['a style injection', '#000000;}body{display:none'],
    ['a number', 7],
    ['missing', undefined],
  ])('refuses a theme color that is %s', (_name, value) => {
    for (const key of ['pageBg', 'accent', 'accent2']) {
      expect(() => render(withTheme({ [key]: value }))).toThrow(REFUSED);
    }
  });

  it.each([
    ['uppercase', 'ABCDEFGHIJ'],
    ['too short', 'abc'],
    ['an attribute break', 'abcdefghij"]{}'],
    ['a number', 12],
  ])('refuses a section id that is %s', (_name, value) => {
    const sections = example.sections.map((section, index) =>
      index === 1 ? { ...section, id: value } : section,
    );

    expect(() => render({ sections })).toThrow(REFUSED);
  });

  it.each([
    ['a flat color that is not hex', { type: 'cor', color: 'red);}' }],
    ['a gradient with a bad end', { type: 'degrade', from: '#000000', to: 'x', angle: 90 }],
    [
      'a gradient with an unknown angle',
      { type: 'degrade', from: '#000000', to: '#FFFFFF', angle: 45 },
    ],
    ['an unknown pattern', { type: 'efeito', pattern: 'x;}' }],
    ['an image with an unknown effect', { ...IMAGE, effect: 'x' }],
    ['an image with an unknown overlay', { ...IMAGE, overlay: 7 }],
    ['an image with a key that breaks out of the url', { ...IMAGE, imageKey: 'x"),url("data:' }],
    ['an image with a key of another shape', { ...IMAGE, imageKey: 'https://evil.example/a.png' }],
    ['an image with a key that is a number', { ...IMAGE, imageKey: 7 }],
    ['an image with a key that is null', { ...IMAGE, imageKey: null }],
    ['an image without a key', { type: 'imagem', effect: 'zoom', overlay: 0 }],
    ['a gradient with a bad start', { type: 'degrade', from: 'x', to: '#FFFFFF', angle: 90 }],
    ['a mare with an unknown overlay', { ...MARE, overlay: 7 }],
    ['a mare with a value below its minimum', { ...MARE, scale: 0 }],
    ['an unknown type', { type: 'script' }],
    ['text', 'cor'],
    ['a mare with a bad color', { ...MARE, colors: ['#112233', 'red'] }],
    ['a mare with one color', { ...MARE, colors: ['#112233'] }],
    ['a mare with seven colors', { ...MARE, colors: Array(7).fill('#112233') }],
    ['a mare with a bad base color', { ...MARE, background: 'x' }],
    ['a mare with an unknown preset', { ...MARE, preset: 'x' }],
    ['a mare with an unknown style', { ...MARE, style: 'x' }],
    ['a mare with an unknown pointer', { ...MARE, pointer: 'x' }],
    ['a mare with a value out of range', { ...MARE, speed: 99 }],
    ['a mare with a value that is text', { ...MARE, grain: '0.1' }],
  ])('refuses a section background that is %s', (_name, background) => {
    const sections = example.sections.map((section, index) =>
      index === 1 ? { ...section, background } : section,
    );

    expect(() => render({ sections })).toThrow(REFUSED);
  });

  it.each([
    ['a mare', MARE],
    ['a mare at its minimums with six colors', MARE_LOW],
    ['an uploaded image', IMAGE],
    ['a pattern', { type: 'efeito', pattern: 'pontos' }],
    ['a radial gradient', { type: 'degrade', from: '#000000', to: '#ffffff', angle: 'radial' }],
    ['a gradient at an angle', { type: 'degrade', from: '#000000', to: '#FFFFFF', angle: 135 }],
    ['a flat color', { type: 'cor', color: '#abcdef' }],
    ['the theme', { type: 'tema' }],
  ])(
    'accepts %s as a section background and leaves the page data unchanged',
    (_name, background) => {
      const sections = example.sections.map((section, index) =>
        index === 1 ? { ...section, background } : section,
      );
      const changes = { sections };

      expect(dataOf(render(changes))).toEqual(
        JSON.parse(JSON.stringify({ ...example, apps: {}, ...changes })),
      );
    },
  );

  it('leaves the data of a page without background presets unchanged', () => {
    expect(dataOf(render({}))).toEqual({ ...example, apps: {} });
  });

  it.each([
    ['without a background', { id: 'klmnopqrst', name: 'x' }],
    ['with the theme', { id: 'klmnopqrst', name: 'x', background: { type: 'tema' } }],
    ['with an image', { id: 'klmnopqrst', name: 'x', background: IMAGE }],
  ])('drops a background preset %s', (_name, preset) => {
    const html = render({
      customStyles: { ...example.customStyles, backgrounds: [preset] },
    });

    expect(
      (dataOf(html) as { customStyles: { backgrounds: unknown[] } }).customStyles.backgrounds,
    ).toEqual([]);
  });

  it('drops a background preset with a bad value and keeps the others', () => {
    const good = { id: GOOD_ID, name: 'Sky', background: { type: 'cor', color: '#112233' } };
    const mare = { id: 'klmnopqrst', name: 'Sea', background: MARE };
    const bad = [
      { ...good, id: 'uvwxyzabcd', background: { type: 'cor', color: 'x' } },
      { ...mare, id: 'efghijklmn', background: { ...MARE, colors: ['x', '#112233'] } },
      { ...good, id: 'x"]' },
    ];
    const html = render({
      customStyles: { ...example.customStyles, backgrounds: [good, ...bad, mare] },
    });

    expect(
      (dataOf(html) as { customStyles: { backgrounds: unknown[] } }).customStyles.backgrounds,
    ).toEqual([good, mare]);
  });

  it('refuses background presets that are not a list', () => {
    expect(() => render({ customStyles: { ...example.customStyles, backgrounds: 'x' } })).toThrow(
      REFUSED,
    );
  });

  it('refuses sections that are not a list of objects', () => {
    expect(() => render({ sections: 'x' })).toThrow(REFUSED);
    expect(() => render({ sections: [null] })).toThrow(REFUSED);
  });

  it('refuses a chosen custom style id that is malformed', () => {
    expect(() => render(withTheme({ customButton: 'x"]{}' }))).toThrow(REFUSED);
    expect(() => render(withTheme({ customCard: 5 }))).toThrow(REFUSED);
  });

  it.each([
    ['a fill that is not hex', { fill: 'url(//x)' }],
    ['a text color that is not hex', { text: 'red' }],
    [
      'a gradient with a bad end',
      { fill: undefined, gradient: { from: '#000000', to: 'x', angle: 90 } },
    ],
    [
      'a gradient with a bad angle',
      { fill: undefined, gradient: { from: '#000000', to: '#FFFFFF', angle: '1);}' } },
    ],
    ['a border with a bad color', { border: { width: 1, color: 'x' } }],
    ['a border with a bad width', { border: { width: '1px;', color: '#000000' } }],
    ['a shadow with a bad color', { shadow: { y: 1, blur: 1, color: 'x', opacity: 50 } }],
    [
      'a shadow with a bad length',
      { shadow: { y: '1px', blur: 1, color: '#000000', opacity: 50 } },
    ],
    ['a glow with a bad color', { glow: { size: 4, color: 'x' } }],
    ['a radius that is text', { radius: '4px;' }],
    ['an id that is malformed', { id: 'x"]' }],
  ])('drops a custom style with %s and keeps the others', (_name, broken) => {
    const other = { ...GOOD_LOOK, id: 'klmnopqrst' };
    for (const kind of KINDS) {
      const html = render(withLooks(kind, [{ ...GOOD_LOOK, ...broken }, other]));

      expect(looksOf(html, kind)).toEqual([other]);
    }
  });

  it('accepts a radial gradient and every optional part', () => {
    const full = {
      ...GOOD_LOOK,
      fill: undefined,
      gradient: { from: '#000000', to: '#FFFFFF', angle: 'radial' },
      border: { width: 1, color: '#000000' },
      shadow: { y: 1, blur: 2, color: '#000000', opacity: 50 },
      glow: { size: 4, color: '#000000' },
      radius: 8,
    };

    for (const kind of KINDS) {
      expect(looksOf(render(withLooks(kind, [full])), kind)).toHaveLength(1);
    }
  });

  it('refuses custom styles that are missing or not lists', () => {
    expect(() => render({ customStyles: undefined })).toThrow(REFUSED);
    expect(() => render({ customStyles: { ...example.customStyles, cards: 'x' } })).toThrow(
      REFUSED,
    );
  });

  it.each([1, 2, 3, 4, 5])('accepts an older schema version %i', (schemaVersion) => {
    expect(() => render({ schemaVersion })).not.toThrow();
  });

  it('accepts lowercase hex colors and a page without custom backgrounds', () => {
    const html = render({
      ...withTheme({ pageBg: '#ffffff', accent: '#0e6e78', accent2: '#ff7a3d' }),
      customStyles: { cards: [], buttons: [{ ...GOOD_LOOK, fill: '#aabbcc' }] },
    });

    expect(looksOf(html, 'buttons')).toHaveLength(1);
    expect(dataOf(html)).not.toHaveProperty('customStyles.backgrounds');
  });
});

const FREE_SHAPE = {
  id: 'free000001',
  kind: 'forma',
  x: 10,
  y: 10,
  w: 120,
  rot: 0,
  z: 1,
  opacity: 100,
  color: '#112233',
  shape: 'circulo',
  glow: false,
};

const FREE_MOTION = {
  entrance: 'surgir',
  duration: 500,
  delay: 0,
  easing: 'suave',
  loop: 'nenhuma',
};

const withFree = (element: object) => ({
  sections: example.sections.map((section, index) =>
    index === 1 ? { ...section, free: [element] } : section,
  ),
});

describe('language page free layer values', () => {
  it.each([
    ['a colored shape', FREE_SHAPE],
    ['an uncolored shape', { ...FREE_SHAPE, color: undefined }],
    ['the lowest bounds', { ...FREE_SHAPE, x: 0, y: 0, w: 24, rot: -45, opacity: 25 }],
    ['the highest bounds', { ...FREE_SHAPE, x: 1000, y: 2000, w: 1200, rot: 45 }],
    ['a motion', { ...FREE_SHAPE, animation: FREE_MOTION }],
    ['the highest layer', { ...FREE_SHAPE, z: 99 }],
    [
      'a motion at its maximums',
      { ...FREE_SHAPE, animation: { ...FREE_MOTION, duration: 2000, delay: 1500 } },
    ],
  ])('accepts %s', (_name, element) => {
    expect(() => render(withFree(element))).not.toThrow();
  });

  it.each([
    ['a color that is not hex', { color: 'red' }],
    ['a color that breaks out of the style', { color: '#000000;background:url(x)' }],
    ['a color that is a number', { color: 7 }],
    ['an x that is text', { x: '0;background:url(x)' }],
    ['an x above its maximum', { x: 1001 }],
    ['a y below its minimum', { y: -1 }],
    ['a width below its minimum', { w: 23 }],
    ['a rotation above its maximum', { rot: 46 }],
    ['an opacity outside the set', { opacity: 60 }],
    ['a motion with an unknown entrance', { animation: { ...FREE_MOTION, entrance: 'x;}' } }],
    ['a motion with an unknown easing', { animation: { ...FREE_MOTION, easing: 'x' } }],
    ['a motion with an unknown loop', { animation: { ...FREE_MOTION, loop: 'x' } }],
    ['a motion with a duration that is text', { animation: { ...FREE_MOTION, duration: '5s' } }],
    ['a motion with a delay above its maximum', { animation: { ...FREE_MOTION, delay: 1501 } }],
    ['a motion that is text', { animation: 'x' }],
    ['an x below zero', { x: -1 }],
    ['a y above its maximum', { y: 2001 }],
    ['a width above its maximum', { w: 1201 }],
    ['a rotation below its minimum', { rot: -46 }],
    ['a layer above its maximum', { z: 100 }],
    ['a layer below zero', { z: -1 }],
    ['an x that is not whole', { x: 10.5 }],
    ['a duration above its maximum', { animation: { ...FREE_MOTION, duration: 2001 } }],
    ['a negative duration', { animation: { ...FREE_MOTION, duration: -1 } }],
    ['a negative delay', { animation: { ...FREE_MOTION, delay: -1 } }],
    ['a duration that is not whole', { animation: { ...FREE_MOTION, duration: 10.5 } }],
  ])('refuses a free element with %s', (_name, changes) => {
    expect(() => render(withFree({ ...FREE_SHAPE, ...changes }))).toThrow(REFUSED);
  });

  it('refuses a free element that is not an object and a section without a free list', () => {
    expect(() => render(withFree('x' as unknown as object))).toThrow(REFUSED);
    for (const free of ['x', null]) {
      const sections = example.sections.map((section, index) =>
        index === 1 ? { ...section, free } : section,
      );

      expect(() => render({ sections })).toThrow(REFUSED);
    }
  });

  const SECTION_MOTION = { ...FREE_MOTION, stagger: 400 };

  const withSectionMotion = (animation: unknown) => ({
    sections: example.sections.map((section, index) =>
      index === 1 ? { ...section, animation } : section,
    ),
  });

  it.each([
    ['a motion at its maximum stagger', { itens: SECTION_MOTION }],
    ['no motion', {}],
  ])('accepts a section with %s', (_name, animation) => {
    expect(() => render(withSectionMotion(animation))).not.toThrow();
  });

  it.each([
    ['an unknown entrance', { titulo: { ...FREE_MOTION, entrance: 'x;}' } }],
    ['an unknown loop', { texto: { ...FREE_MOTION, loop: 'x' } }],
    ['a delay that is text', { titulo: { ...FREE_MOTION, delay: '1s' } }],
    ['a stagger above its maximum', { itens: { ...SECTION_MOTION, stagger: 401 } }],
    ['a stagger that is text', { itens: { ...SECTION_MOTION, stagger: '1s' } }],
    ['a part that is text', { titulo: 'x' }],
    ['an animation that is text', 'x'],
  ])('refuses a section animation with %s', (_name, animation) => {
    expect(() => render(withSectionMotion(animation))).toThrow(REFUSED);
  });
});

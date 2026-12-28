import { describe, expect, it } from 'vitest';
import example from '../../../packages/schema/examples/basic-site.json';
import { translatedPage } from '../app/page/documents.ts';

const LANGUAGES = { main: 'pt-BR', position: 'top', public: ['en'] } as const;

const GOOD_ID = 'abcdefghij';
const GOOD_LOOK = { id: GOOD_ID, name: 'Own', fill: '#112233', text: '#FFFFFF' };
const REFUSED = 'invalid language page';

const render = (changes: object) =>
  translatedPage(
    JSON.stringify({ ...example, apps: {}, ...changes }),
    'loja.plovatto.dev',
    LANGUAGES,
  );

const withTheme = (theme: object) => ({ theme: { ...example.theme, ...theme } });

const withButtons = (buttons: unknown[], theme: object = {}) => ({
  customStyles: { ...example.customStyles, buttons },
  ...withTheme(theme),
});

const dataOf = (html: string): unknown => {
  const match = /<script type="application\/json" id="site-data">(.*?)<\/script>/s.exec(html);
  return JSON.parse(match?.[1] ?? 'null');
};

const buttonsOf = (html: string) =>
  (dataOf(html) as { customStyles: { buttons: unknown[] } }).customStyles.buttons;

describe('language page values', () => {
  it('renders a page whose colors, ids and styles are well formed', () => {
    const html = render(withButtons([GOOD_LOOK], { customButton: GOOD_ID }));

    expect(buttonsOf(html)).toEqual([GOOD_LOOK]);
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
    const html = render(withButtons([{ ...GOOD_LOOK, ...broken }, other]));

    expect(buttonsOf(html)).toEqual([other]);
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

    expect(buttonsOf(render(withButtons([full])))).toHaveLength(1);
  });

  it('refuses custom styles that are missing or not lists', () => {
    expect(() => render({ customStyles: undefined })).toThrow(REFUSED);
    expect(() => render({ customStyles: { ...example.customStyles, cards: 'x' } })).toThrow(
      REFUSED,
    );
  });
});

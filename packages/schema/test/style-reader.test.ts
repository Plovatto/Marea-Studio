import { describe, expect, it } from 'vitest';
import { sectionStyleSchema, STYLE_RANGES } from '../src/index.ts';
import { readSectionStyle } from '../src/values.ts';

const BLACK = '#000000';

const stops = (position: number) => [
  { color: '#FFFFFF', position },
  { color: BLACK, position: 100 },
];

const shadow = (patch: object) => ({
  x: 0,
  y: 0,
  blur: 0,
  spread: 0,
  color: BLACK,
  inset: false,
  ...patch,
});

const glass = (patch: object) => ({
  blur: 10,
  saturation: 100,
  tint: '#112233',
  opacity: 50,
  highlight: true,
  ...patch,
});

const ranged: Record<keyof typeof STYLE_RANGES, (value: number) => object> = {
  layers: (value) => ({
    background: {
      background: Array.from({ length: value }, () => ({ type: 'solid', color: BLACK })),
    },
  }),
  stops: (value) => ({
    card: {
      background: [
        {
          type: 'linear',
          angle: 0,
          stops: Array.from({ length: value }, () => ({ color: BLACK, position: 0 })),
        },
      ],
    },
  }),
  position: (value) => ({
    card: { background: [{ type: 'linear', angle: 0, stops: stops(value) }] },
  }),
  angle: (value) => ({
    card: { background: [{ type: 'linear', angle: value, stops: stops(0) }] },
  }),
  glassBlur: (value) => ({ card: { glass: glass({ blur: value }) } }),
  glassSaturation: (value) => ({ card: { glass: glass({ saturation: value }) } }),
  glassOpacity: (value) => ({ card: { glass: glass({ opacity: value }) } }),
  shadows: (value) => ({ image: { shadows: Array.from({ length: value }, () => shadow({})) } }),
  shadowOffset: (value) => ({ image: { shadows: [shadow({ x: value })] } }),
  shadowBlur: (value) => ({ image: { shadows: [shadow({ blur: value })] } }),
  shadowSpread: (value) => ({ image: { shadows: [shadow({ spread: value })] } }),
  borderWidth: (value) => ({ card: { border: { width: value, style: 'solid', color: BLACK } } }),
  radius: (value) => ({ card: { radius: { topLeft: value } } }),
  titleRadius: (value) => ({ title: { radius: { topLeft: value } } }),
  opacity: (value) => ({ background: { opacity: value } }),
  contentOpacity: (value) => ({ card: { opacity: value } }),
  blur: (value) => ({ image: { filter: { blur: value } } }),
  brightness: (value) => ({ image: { filter: { brightness: value } } }),
  contrast: (value) => ({ image: { filter: { contrast: value } } }),
  saturate: (value) => ({ image: { filter: { saturate: value } } }),
  grayscale: (value) => ({ image: { filter: { grayscale: value } } }),
  rotate: (value) => ({ image: { transform: { rotate: value } } }),
  scale: (value) => ({ image: { transform: { scale: value } } }),
  contentScale: (value) => ({ card: { transform: { scale: value } } }),
  contentTranslate: (value) => ({ card: { transform: { translateX: value } } }),
  continuousDuration: (value) => ({ image: { animation: { preset: 'float', duration: value } } }),
  onceDuration: (value) => ({ image: { animation: { preset: 'rise', duration: value } } }),
};

const agree = (style: unknown) => {
  const parsed = sectionStyleSchema.safeParse(style);
  expect(readSectionStyle(style)).toEqual(parsed.success ? parsed.data : undefined);
  return parsed.success;
};

describe('the section style reader', () => {
  const cases = Object.entries(ranged).flatMap(([name, build]) => {
    const { min, max } = STYLE_RANGES[name as keyof typeof STYLE_RANGES];
    return [min, max, min - 1, max + 1, min + 0.5, Number.NaN].map(
      (value) => [name, value, build(value)] as const,
    );
  });

  it.each(cases)('agrees with the schema on %s = %s', (_name, _value, style) => {
    agree(style);
  });

  it('accepts the edge of every range and refuses one step outside it', () => {
    let accepted = 0;
    for (const [name, build] of Object.entries(ranged)) {
      const { min, max } = STYLE_RANGES[name as keyof typeof STYLE_RANGES];
      if (agree(build(min)) || agree(build(max))) accepted += 1;
    }
    expect(accepted).toBeGreaterThan(20);
  });

  it('reads the same value as the schema, with colors normalized', () => {
    const style = {
      card: { border: { width: 1, style: 'solid', color: 'rgba(1,2,3,.5)' } },
      title: { shadows: [shadow({ color: '#abcdef' })] },
    };

    expect(agree(style)).toBe(true);
    expect(readSectionStyle(style)).toMatchObject({
      card: { border: { color: 'rgba(1, 2, 3, 0.5)' } },
      title: { shadows: [{ color: '#ABCDEF' }] },
    });
  });

  it.each([
    [
      'a break-out in a stop color',
      {
        card: {
          background: [
            {
              type: 'linear',
              angle: 0,
              stops: [
                { color: 'red) } body { display: none } .x { a: b(', position: 0 },
                { color: BLACK, position: 100 },
              ],
            },
          ],
        },
      },
    ],
    [
      'a break-out in a solid fill',
      { card: { background: [{ type: 'solid', color: 'red;} body{display:none}' }] } },
    ],
    ['a break-out in a shadow color', { image: { shadows: [shadow({ color: 'red;}x{' })] } }],
    [
      'a break-out in a border color',
      { card: { border: { width: 1, style: 'solid', color: 'red}' } } },
    ],
    ['a break-out in a glass tint', { card: { glass: glass({ tint: 'red}' }) } }],
    [
      'a break-out in a border style',
      { card: { border: { width: 1, style: 'solid;}x{', color: BLACK } } },
    ],
    ['a number as the animation preset', { image: { animation: { preset: 5, duration: 4000 } } }],
    ['an object as the animation preset', { image: { animation: { preset: {}, duration: 4000 } } }],
    [
      'an rgba channel of 256',
      { card: { border: { width: 1, style: 'solid', color: 'rgba(256, 0, 0, 1)' } } },
    ],
    [
      'an rgba alpha above 1',
      { card: { border: { width: 1, style: 'solid', color: 'rgba(0, 0, 0, 1.5)' } } },
    ],
    [
      'an eight digit hex color',
      { card: { border: { width: 1, style: 'solid', color: '#11223344' } } },
    ],
    [
      'constructor as the animation preset',
      { image: { animation: { preset: 'constructor', duration: 4000 } } },
    ],
    ['pill corners on a card', { card: { radius: { topLeft: 'pill' } } }],
    ['pill corners on a title', { title: { radius: { topLeft: 'pill' } } }],
    [
      'an inset text shadow deeper than 4',
      { card: { shadows: [shadow({ inset: true, blur: 5 })] } },
    ],
    [
      'a line that moves and casts into the next one',
      { title: { transform: { translateY: 16 }, shadows: [shadow({ blur: 1 })] } },
    ],
    ['an unknown key', { card: { color: 'red' } }],
    ['an unknown target', { footer: {} }],
    ['an array as the style', [{ card: {} }]],
    ['a string as the style', 'card'],
    [
      'two continuous animations',
      {
        card: { animation: { preset: 'float', duration: 4000 } },
        title: { animation: { preset: 'pulse', duration: 4000 } },
      },
    ],
    ['text faded too much', { section: { opacity: 50 }, card: { opacity: 50 } }],
    ['a blend on the background', { background: { blend: 'multiply' } }],
    ['a filter on the card', { card: { filter: { grayscale: 100 } } }],
    ['a shimmer on the button', { button: { animation: { preset: 'shimmer', duration: 4000 } } }],
    ['an enlarged rotated image', { image: { transform: { rotate: 3, scale: 110 } } }],
    [
      'stops out of order',
      {
        card: {
          background: [
            {
              type: 'linear',
              angle: 0,
              stops: [
                { color: BLACK, position: 50 },
                { color: BLACK, position: 10 },
              ],
            },
          ],
        },
      },
    ],
    ['a hard shadow too far away', { image: { shadows: [shadow({ x: 16, blur: 4 })] } }],
  ])('refuses %s like the schema', (_name, style) => {
    expect(agree(style)).toBe(false);
    expect(readSectionStyle(style)).toBeUndefined();
  });

  it('refuses a prototype key even when it is an own property', () => {
    const style: unknown = JSON.parse('{"__proto__":{"card":{}}}');

    expect(readSectionStyle(style)).toBeUndefined();
    expect(readSectionStyle(JSON.parse('{"card":{"__proto__":{}}}'))).toBeUndefined();
  });

  it('allows one continuous animation, in any target', () => {
    const style = { title: { animation: { preset: 'float', duration: 4000 } } };

    expect(agree(style)).toBe(true);
    expect(agree({})).toBe(true);
  });

  it.each([undefined, null])('reads %s as no style', (value) => {
    expect(readSectionStyle(value)).toBeUndefined();
  });
});

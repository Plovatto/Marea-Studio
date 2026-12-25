import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import { isKnownVersion, migrate, SiteError } from '../migrations/index.ts';
import {
  LIMITS,
  publishedSite,
  SITE_VERSION,
  siteSchema,
  STYLE_ANIMATION_IDS,
  STYLE_BLEND_MODES,
  STYLE_BORDER_STYLES,
  STYLE_RANGES,
  STYLE_SHADOW_REACH,
  STYLE_TARGETS,
  styleOverBudget,
} from '../src/index.ts';

const HERO = 0;
const BENEFITS = 1;

const stops = [
  { color: '#FF6EC7', position: 0 },
  { color: '#8B5CF6', position: 100 },
];

const rich = {
  background: [
    { type: 'linear', angle: 135, stops },
    { type: 'radial', shape: 'circle', x: 50, y: 50, stops },
    { type: 'conic', angle: 0, x: 50, y: 50, stops },
  ],
  glass: { blur: 12, saturation: 140, tint: '#FFFFFF', opacity: 30, highlight: true },
  shadows: [
    { x: 0, y: 8, blur: 8, spread: 0, color: 'rgba(0, 0, 0, 0.25)', inset: false },
    { x: 0, y: 1, blur: 0, spread: 0, color: '#FFFFFF', inset: true },
  ],
  border: { width: 1, style: 'solid', color: 'rgba(255, 255, 255, 0.4)' },
  radius: { topLeft: 24, topRight: 12, bottomRight: 0, bottomLeft: 64 },
  opacity: 90,
  transform: { scale: 96, translateX: 4, translateY: -4 },
  animation: { preset: 'float', duration: 6000 },
};

function withStyle(index: number, style: unknown): unknown {
  const site: { sections: Record<string, unknown>[] } = structuredClone(example);
  const target = site.sections[index];
  if (!target) throw new Error('fixture');
  target.style = style;
  return site;
}

const accepts = (style: unknown, index = BENEFITS) =>
  siteSchema.safeParse(withStyle(index, style)).success;

const onCard = (element: unknown) => ({ card: element });

const onImage = (element: unknown) => ({ image: element });

const parsedStyle = (style: unknown, index = BENEFITS) => {
  const section = siteSchema.parse(withStyle(index, style)).sections[index];
  return section?.style;
};

describe('element style contract', () => {
  it('accepts a rich style on every target and keeps it as written', () => {
    const style = Object.fromEntries(STYLE_TARGETS.map((target) => [target, { opacity: 80 }]));
    expect(parsedStyle(style)).toEqual(style);
    expect(parsedStyle(onCard(rich))).toEqual(onCard(rich));
  });

  it('accepts a section without style and an empty style', () => {
    expect(siteSchema.safeParse(structuredClone(example)).success).toBe(true);
    expect(accepts({})).toBe(true);
    expect(accepts({ card: {} })).toBe(true);
  });

  it('refuses an unknown target and an unknown property at every level', () => {
    expect(accepts({ footer: {} })).toBe(false);
    expect(accepts(onCard({ cursor: 'pointer' }))).toBe(false);
    expect(accepts(onCard({ glass: { ...rich.glass, extra: 1 } }))).toBe(false);
    expect(accepts(onCard({ shadows: [{ ...rich.shadows[0], extra: 1 }] }))).toBe(false);
    expect(accepts(onCard({ radius: { topLeft: 1, extra: 1 } }))).toBe(false);
    expect(accepts(onCard({ background: [{ type: 'solid', color: '#000000', extra: 1 }] }))).toBe(
      false,
    );
  });

  it.each(['position', 'zIndex', 'z-index', 'content', 'display', 'transition', 'perspective'])(
    'refuses the forbidden property %s',
    (property) => {
      expect(accepts(onCard({ [property]: 'fixed' }))).toBe(false);
      expect(accepts(onCard({ [property]: 1 }))).toBe(false);
      expect(accepts({ [property]: {} })).toBe(false);
    },
  );

  it.each(['fixed', 'sticky', 'url(https://x.test/a.png)', 'url("a")', '1; position: fixed'])(
    'refuses %s in every free value',
    (value) => {
      expect(accepts(onImage({ blend: value }))).toBe(false);
      expect(accepts(onCard({ border: { ...rich.border, style: value } }))).toBe(false);
      expect(accepts(onCard({ border: { ...rich.border, color: value } }))).toBe(false);
      expect(accepts(onCard({ glass: { ...rich.glass, tint: value } }))).toBe(false);
      expect(accepts(onCard({ animation: { preset: value, duration: 3000 } }))).toBe(false);
      expect(accepts(onCard({ background: [{ type: 'solid', color: value }] }))).toBe(false);
      expect(accepts(onCard({ radius: { topLeft: value } }))).toBe(false);
    },
  );
});

describe('colors', () => {
  it.each([
    '#000000',
    '#abcdef',
    '#ABCDEF',
    'rgba(0, 0, 0, 0)',
    'rgba(255,255,255,1)',
    'rgba(1, 2, 3, .5)',
  ])('accepts %s', (value) => {
    expect(accepts(onCard({ border: { width: 1, style: 'solid', color: value } }))).toBe(true);
  });

  it('writes a hex color in upper case and an rgba color in one canonical form', () => {
    const style = parsedStyle(
      onCard({
        shadows: [
          { x: 0, y: 0, blur: 0, spread: 0, color: '#abcdef', inset: false },
          { x: 0, y: 0, blur: 0, spread: 0, color: 'rgba(1,2,3,.50)', inset: false },
        ],
      }),
    );
    expect(style?.card?.shadows?.map((shadow) => shadow.color)).toEqual([
      '#ABCDEF',
      'rgba(1, 2, 3, 0.5)',
    ]);
    const again = parsedStyle(style);
    expect(again).toEqual(style);
  });

  it.each([
    'red',
    'transparent',
    'currentColor',
    '#FFF',
    '#FFFFFFFF',
    '#GGGGGG',
    '#FFFFFF;',
    'rgb(1, 2, 3)',
    'rgba(256, 0, 0, 1)',
    'rgba(0, 0, 0, 1.5)',
    'rgba(0, 0, 0, 2)',
    'rgba(0, 0, 0, -0.1)',
    'rgba(-1, 0, 0, 1)',
    'rgba(0, 0, 0, 0.5);}',
    'rgba(0, 0, 0, 0.5) url(x)',
    'rgba(0, 0, 0, 0.5)\n',
    'var(--x)',
    'color-mix(in srgb, red, blue)',
    '',
    7,
    null,
  ])('refuses the color %j', (value) => {
    expect(accepts(onCard({ border: { width: 1, style: 'solid', color: value } }))).toBe(false);
    expect(accepts(onCard({ background: [{ type: 'solid', color: value }] }))).toBe(false);
  });
});

const flat = { ...rich.shadows[0], y: 0, blur: 0, spread: -20 };

type Case = readonly [string, (value: unknown) => unknown, number, number];

const cases: readonly Case[] = [
  ['glass blur', (blur) => onCard({ glass: { ...rich.glass, blur } }), 0, 24],
  [
    'glass saturation',
    (saturation) => onCard({ glass: { ...rich.glass, saturation } }),
    STYLE_RANGES.glassSaturation.min,
    STYLE_RANGES.glassSaturation.max,
  ],
  [
    'glass opacity',
    (opacity) => onCard({ glass: { ...rich.glass, opacity } }),
    STYLE_RANGES.glassOpacity.min,
    STYLE_RANGES.glassOpacity.max,
  ],
  ['shadow x', (x) => onCard({ shadows: [{ ...flat, x }] }), -16, 16],
  ['shadow y', (y) => onCard({ shadows: [{ ...flat, y }] }), -16, 16],
  ['shadow blur', (blur) => onCard({ shadows: [{ ...flat, spread: -50, blur }] }), 0, 64],
  ['shadow spread', (spread) => onCard({ shadows: [{ ...flat, spread }] }), -50, 16],
  ['border width', (width) => onCard({ border: { ...rich.border, width } }), 0, 8],
  ['corner radius', (topLeft) => onCard({ radius: { topLeft } }), 0, 64],
  ['card opacity', (opacity) => onCard({ opacity }), STYLE_RANGES.contentOpacity.min, 100],
  ['image opacity', (opacity) => onImage({ opacity }), STYLE_RANGES.opacity.min, 100],
  ['filter blur', (blur) => onImage({ filter: { blur } }), 0, 20],
  ['filter brightness', (brightness) => onImage({ filter: { brightness } }), 50, 150],
  ['filter contrast', (contrast) => onImage({ filter: { contrast } }), 50, 150],
  ['filter saturate', (saturate) => onImage({ filter: { saturate } }), 0, 200],
  ['filter grayscale', (grayscale) => onImage({ filter: { grayscale } }), 0, 100],
  ['image rotate', (rotate) => onImage({ transform: { rotate, scale: 100 } }), -5, 5],
  ['scale', (scale) => onCard({ transform: { scale } }), 80, 100],
  ['image scale', (scale) => onImage({ transform: { scale } }), 80, 120],
  ['translate x', (translateX) => onCard({ transform: { translateX } }), -24, 24],
  ['translate y', (translateY) => onCard({ transform: { translateY } }), -24, 24],
  ['linear angle', (angle) => onCard({ background: [{ type: 'linear', angle, stops }] }), 0, 360],
  [
    'conic angle',
    (angle) => onCard({ background: [{ type: 'conic', angle, x: 0, y: 0, stops }] }),
    0,
    360,
  ],
  [
    'radial x',
    (x) => onCard({ background: [{ type: 'radial', shape: 'circle', x, y: 0, stops }] }),
    0,
    100,
  ],
  [
    'radial y',
    (y) => onCard({ background: [{ type: 'radial', shape: 'circle', x: 0, y, stops }] }),
    0,
    100,
  ],
  [
    'stop position',
    (position) =>
      onCard({
        background: [
          {
            type: 'linear',
            angle: 0,
            stops: [
              { color: '#000000', position: 0 },
              { color: '#FFFFFF', position },
            ],
          },
        ],
      }),
    0,
    100,
  ],
  [
    'continuous duration',
    (duration) => onCard({ animation: { preset: 'float', duration } }),
    2000,
    30_000,
  ],
  [
    'one-shot duration',
    (duration) => onCard({ animation: { preset: 'fade_in', duration } }),
    200,
    2000,
  ],
];

describe.each(cases)('range of %s', (_name, make, min, max) => {
  it('accepts the lowest and the highest value', () => {
    expect(accepts(make(min))).toBe(true);
    expect(accepts(make(max))).toBe(true);
  });

  it('refuses one below and one above', () => {
    expect(accepts(make(min - 1))).toBe(false);
    expect(accepts(make(max + 1))).toBe(false);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 1.5, '5', null, true])(
    'refuses %j',
    (value) => {
      expect(accepts(make(value))).toBe(false);
    },
  );
});

describe('shape limits', () => {
  const layer = { type: 'solid', color: '#000000' };
  const stop = (position: number) => ({ color: '#000000', position });
  const linear = (list: unknown[]) =>
    onCard({ background: [{ type: 'linear', angle: 0, stops: list }] });

  it('takes 1 to 3 background layers', () => {
    expect(accepts(onCard({ background: [] }))).toBe(false);
    expect(accepts(onCard({ background: [layer] }))).toBe(true);
    expect(accepts(onCard({ background: [layer, layer, layer] }))).toBe(true);
    expect(accepts(onCard({ background: [layer, layer, layer, layer] }))).toBe(false);
  });

  it('takes 2 to 6 stops in order', () => {
    expect(accepts(linear([stop(0)]))).toBe(false);
    expect(accepts(linear([stop(0), stop(100)]))).toBe(true);
    expect(accepts(linear([0, 10, 20, 30, 40, 50].map(stop)))).toBe(true);
    expect(accepts(linear([0, 10, 20, 30, 40, 50, 60].map(stop)))).toBe(false);
    expect(accepts(linear([stop(50), stop(50)]))).toBe(true);
    expect(accepts(linear([stop(60), stop(40)]))).toBe(false);
  });

  it('takes up to 4 shadows', () => {
    const one = rich.shadows[0];
    expect(accepts(onCard({ shadows: [] }))).toBe(true);
    expect(accepts(onCard({ shadows: [one, one, one, one] }))).toBe(true);
    expect(accepts(onCard({ shadows: [one, one, one, one, one] }))).toBe(false);
  });

  it('takes the closed lists only', () => {
    for (const style of STYLE_BORDER_STYLES) {
      expect(accepts(onCard({ border: { ...rich.border, style } }))).toBe(true);
    }
    for (const blend of STYLE_BLEND_MODES) expect(accepts(onImage({ blend }))).toBe(true);
    for (const blend of ['difference', 'exclusion', 'hue', 'normal', 'plus-lighter']) {
      expect(accepts(onImage({ blend }))).toBe(false);
    }
    for (const preset of STYLE_ANIMATION_IDS) {
      const duration = preset === 'fade_in' || preset === 'rise' || preset === 'pop' ? 500 : 4000;
      expect(accepts(onImage({ animation: { preset, duration } }))).toBe(true);
    }
    expect(accepts(onCard({ animation: { preset: 'spin', duration: 4000 } }))).toBe(false);
    expect(accepts(onCard({ radius: { topLeft: 'round' } }))).toBe(false);
    expect(
      accepts(onCard({ background: [{ type: 'radial', shape: 'square', x: 0, y: 0, stops }] })),
    ).toBe(false);
  });

  it('refuses a duration of the other kind of preset', () => {
    expect(accepts(onCard({ animation: { preset: 'float', duration: 1999 } }))).toBe(false);
    expect(accepts(onCard({ animation: { preset: 'fade_in', duration: 2001 } }))).toBe(false);
    expect(accepts(onCard({ animation: { preset: 'float' } }))).toBe(false);
  });
});

describe('animation budget', () => {
  const loop = (preset: string) => ({ animation: { preset, duration: 4000 } });

  it('takes one continuous animation per section and refuses the second', () => {
    expect(accepts({ card: loop('float') })).toBe(true);
    expect(accepts({ card: loop('float'), title: loop('pulse') })).toBe(false);
    expect(accepts({ card: loop('float'), image: loop('gradient_shift') })).toBe(false);
  });

  it('lets a one-shot animation sit next to the continuous one', () => {
    const once = { animation: { preset: 'rise', duration: 600 } };
    expect(accepts({ card: loop('float'), title: once, button: once })).toBe(true);
  });

  it('counts per section, so two sections may each have one', () => {
    const site: { sections: Record<string, unknown>[] } = structuredClone(example);
    for (const section of site.sections.slice(0, 3)) section.style = { card: loop('sway') };
    expect(siteSchema.safeParse(site).success).toBe(true);
  });
});

describe('glass is never a reason to refuse a draft', () => {
  const glass = { glass: rich.glass };

  function glassOn(count: number) {
    const site: { sections: Record<string, unknown>[] } = structuredClone(example);
    site.sections.slice(0, count).forEach((section) => {
      section.style = { card: glass, button: glass, title: glass };
    });
    return site;
  }

  it('accepts glass on every section and on more elements than the page can draw', () => {
    expect(LIMITS.glassElements).toBe(6);
    expect(siteSchema.safeParse(glassOn(1)).success).toBe(true);
    expect(siteSchema.safeParse(glassOn(7)).success).toBe(true);
    expect(siteSchema.safeParse(glassOn(19)).success).toBe(true);
  });
});

describe('content that must stay readable', () => {
  const CONTENT = ['card', 'button', 'title'] as const;
  const alone = (target: string, element: unknown) => ({ [target]: element });

  it.each([...CONTENT, 'section'])('keeps %s at 40 percent or more', (target) => {
    expect(accepts(alone(target, { opacity: 40 }))).toBe(true);
    expect(accepts(alone(target, { opacity: 39 }))).toBe(false);
    expect(accepts(alone(target, { opacity: 10 }))).toBe(false);
  });

  it.each(['background', 'image'])('lets %s fade down to 10 percent', (target) => {
    expect(accepts(alone(target, { opacity: 10 }))).toBe(true);
    expect(accepts(alone(target, { opacity: 9 }))).toBe(false);
  });

  it.each([...CONTENT, 'section', 'background'])('refuses every filter on %s', (target) => {
    expect(accepts(alone(target, { filter: { blur: 1 } }))).toBe(false);
    expect(accepts(alone(target, { filter: { brightness: 100 } }))).toBe(false);
    expect(accepts(alone(target, { filter: { contrast: 100 } }))).toBe(false);
    expect(accepts(alone(target, { filter: { saturate: 150 } }))).toBe(false);
    expect(accepts(alone(target, { filter: { grayscale: 20 } }))).toBe(false);
  });

  it.each([...CONTENT, 'section', 'background'])('refuses a blend mode on %s', (target) => {
    expect(accepts(alone(target, { blend: 'multiply' }))).toBe(false);
  });

  it('takes blur, brightness, contrast, saturate, grayscale and blend on the image only', () => {
    const filter = { blur: 20, brightness: 50, contrast: 150, saturate: 0, grayscale: 100 };
    expect(accepts(alone('image', { filter }))).toBe(true);
    expect(accepts(alone('image', { blend: 'multiply' }))).toBe(true);
    expect(accepts(alone('image', { animation: { preset: 'shimmer', duration: 4000 } }))).toBe(
      true,
    );
  });

  it('keeps the background covering the whole section', () => {
    expect(accepts(alone('background', { radius: { topLeft: 4 } }))).toBe(false);
    expect(accepts(alone('background', { transform: { scale: 100 } }))).toBe(false);
    for (const preset of ['float', 'pulse', 'sway', 'rise', 'pop', 'shimmer']) {
      const duration = ['rise', 'pop'].includes(preset) ? 500 : 4000;
      expect(accepts(alone('background', { animation: { preset, duration } }))).toBe(false);
    }
    for (const [preset, duration] of [
      ['gradient_shift', 4000],
      ['fade_in', 500],
    ] as const) {
      expect(accepts(alone('background', { animation: { preset, duration } }))).toBe(true);
    }
    expect(accepts(alone('background', { border: rich.border, shadows: rich.shadows }))).toBe(true);
  });

  it.each(CONTENT)('refuses a shimmer on %s, because it brightens the text', (target) => {
    expect(accepts(alone(target, { animation: { preset: 'shimmer', duration: 4000 } }))).toBe(
      false,
    );
    expect(accepts(alone(target, { animation: { preset: 'float', duration: 4000 } }))).toBe(true);
  });

  it('refuses the product of the section and the content opacity below 40 percent', () => {
    expect(accepts({ section: { opacity: 80 }, card: { opacity: 50 } })).toBe(true);
    expect(
      accepts({ section: { opacity: 80 }, card: { opacity: 50 }, title: { opacity: 49 } }),
    ).toBe(false);
    expect(accepts({ section: { opacity: 63 }, card: { opacity: 63 } })).toBe(false);
    expect(accepts({ section: { opacity: 64 }, card: { opacity: 63 } })).toBe(true);
    for (const target of CONTENT) {
      expect(accepts({ section: { opacity: 50 }, [target]: { opacity: 79 } })).toBe(false);
      expect(accepts({ section: { opacity: 50 }, [target]: { opacity: 80 } })).toBe(true);
    }
    expect(accepts({ section: { opacity: 40 }, background: { opacity: 10 } })).toBe(true);
  });

  it('keeps the section where it is: no transform, only calm animation', () => {
    expect(accepts({ section: { transform: { rotate: 1 } } })).toBe(false);
    for (const preset of ['float', 'pulse', 'sway', 'rise', 'pop', 'shimmer']) {
      const duration = ['rise', 'pop'].includes(preset) ? 500 : 4000;
      expect(accepts({ section: { animation: { preset, duration } } })).toBe(false);
    }
    for (const [preset, duration] of [
      ['gradient_shift', 4000],
      ['fade_in', 500],
    ] as const) {
      expect(accepts({ section: { animation: { preset, duration } } })).toBe(true);
    }
    expect(accepts({ card: { transform: { scale: 90, translateX: 8, translateY: 0 } } })).toBe(
      true,
    );
  });
});

describe('legibility by construction', () => {
  const shadow = { x: 0, y: 0, blur: 0, spread: 0, color: '#FFFFFF', inset: false };
  const reaching = (change: object) => ({ shadows: [{ ...shadow, ...change }] });

  it.each(['card', 'button', 'title', 'section', 'background'])(
    'keeps the hard edge of an outer shadow of %s near the element',
    (target) => {
      const { outer } = STYLE_SHADOW_REACH;
      expect(accepts({ [target]: reaching({ y: outer }) })).toBe(true);
      expect(accepts({ [target]: reaching({ y: outer + 1 }) })).toBe(false);
      expect(accepts({ [target]: reaching({ y: -16, blur: 1 }) })).toBe(false);
      expect(accepts({ [target]: reaching({ x: 16, spread: 1 }) })).toBe(false);
      expect(accepts({ [target]: reaching({ y: 16, spread: -50, blur: 64 }) })).toBe(false);
      expect(accepts({ [target]: reaching({ y: 16, spread: -50, blur: 50 }) })).toBe(true);
      expect(accepts({ [target]: reaching({ y: 76, blur: 52 }) })).toBe(false);
    },
  );

  it.each(['card', 'button', 'title', 'section', 'background'])(
    'keeps an inset shadow of %s from reaching the text',
    (target) => {
      const { inset } = STYLE_SHADOW_REACH;
      expect(accepts({ [target]: reaching({ inset: true, y: 1, blur: inset - 1 }) })).toBe(true);
      expect(accepts({ [target]: reaching({ inset: true, y: 1, blur: inset }) })).toBe(false);
      expect(accepts({ [target]: reaching({ inset: true, spread: 1, blur: inset }) })).toBe(false);
      expect(accepts({ [target]: reaching({ inset: true, x: 16, spread: -50 }) })).toBe(true);
      expect(accepts({ [target]: reaching({ inset: true, blur: 40, spread: -50 }) })).toBe(true);
    },
  );

  it('lets an image keep a deep inset shadow, because it holds no text', () => {
    expect(accepts({ image: reaching({ inset: true, blur: 40 }) })).toBe(true);
    expect(accepts({ image: reaching({ y: -16, blur: 16 }) })).toBe(false);
  });

  it('allows a pill corner on the button and the image only', () => {
    const pill = { radius: { topLeft: 'pill' } };
    expect(accepts({ button: pill })).toBe(true);
    expect(accepts({ image: pill })).toBe(true);
    for (const target of ['card', 'title', 'section']) {
      expect(accepts({ [target]: pill })).toBe(false);
    }
  });

  it('keeps the corners of a title at 12 pixels and of a card or section at 64', () => {
    expect(accepts({ title: { radius: { topLeft: 12 } } })).toBe(true);
    expect(accepts({ title: { radius: { topLeft: 13 } } })).toBe(false);
    for (const target of ['card', 'section', 'button', 'image']) {
      expect(accepts({ [target]: { radius: { topLeft: 64 } } })).toBe(true);
      expect(accepts({ [target]: { radius: { topLeft: 65 } } })).toBe(false);
    }
  });

  it('keeps an image in place: no translation, and no enlarging once it is rotated', () => {
    expect(accepts({ image: { transform: { translateX: 1 } } })).toBe(false);
    expect(accepts({ image: { transform: { translateY: -1 } } })).toBe(false);
    expect(accepts({ image: { transform: { rotate: 5, scale: 100 } } })).toBe(true);
    expect(accepts({ image: { transform: { rotate: 5, scale: 80 } } })).toBe(true);
    expect(accepts({ image: { transform: { rotate: 5, scale: 101 } } })).toBe(false);
    expect(accepts({ image: { transform: { scale: 120 } } })).toBe(true);
  });
});

describe('gaps between lines', () => {
  const shadow = { x: 0, y: 0, blur: 0, spread: 0, color: '#000000', inset: false };
  const lined = (target: string, element: unknown) => accepts({ [target]: element });

  it('never enlarges or rotates a card, a button or a title', () => {
    for (const target of ['card', 'button', 'title']) {
      expect(lined(target, { transform: { scale: 100 } })).toBe(true);
      expect(lined(target, { transform: { scale: 101 } })).toBe(false);
      expect(lined(target, { transform: { scale: 120 } })).toBe(false);
      expect(lined(target, { transform: { rotate: 1 } })).toBe(false);
    }
  });

  it('keeps the move of a title or a button, with its shadow, inside the 16 px gap', () => {
    for (const target of ['button', 'title']) {
      expect(lined(target, { transform: { translateY: 16 } })).toBe(true);
      expect(lined(target, { transform: { translateY: -16 } })).toBe(true);
      expect(lined(target, { transform: { translateY: -24 } })).toBe(false);
      expect(
        lined(target, { transform: { translateY: 24 }, shadows: [{ ...shadow, spread: 16 }] }),
      ).toBe(false);
      expect(
        lined(target, { transform: { translateY: -24 }, shadows: [{ ...shadow, spread: 16 }] }),
      ).toBe(false);
      expect(
        lined(target, { transform: { translateY: 8 }, shadows: [{ ...shadow, blur: 8 }] }),
      ).toBe(true);
      expect(
        lined(target, { transform: { translateY: 9 }, shadows: [{ ...shadow, blur: 8 }] }),
      ).toBe(false);
      expect(lined(target, { transform: { translateX: 24 } })).toBe(true);
    }
  });

  it('leaves the move of a card to its own gap, and ignores inset shadows', () => {
    expect(
      lined('card', { transform: { translateY: 24 }, shadows: [{ ...shadow, spread: 16 }] }),
    ).toBe(true);
    const inset = { ...shadow, inset: true, spread: 0, blur: 1 };
    expect(lined('title', { transform: { translateY: 16 }, shadows: [inset] })).toBe(true);
  });
});

describe('size budget', () => {
  const heavy = (copies: number) => ({
    background: [
      {
        type: 'linear',
        angle: 359,
        stops: Array.from({ length: 6 }, (_, index) => ({
          color: 'rgba(255, 255, 255, 0.999)',
          position: index * 20,
        })),
      },
      {
        type: 'radial',
        shape: 'ellipse',
        x: 100,
        y: 100,
        stops: Array.from({ length: 6 }, (_, index) => ({
          color: 'rgba(255, 255, 255, 0.999)',
          position: index * 20,
        })),
      },
    ],
    shadows: Array.from({ length: copies }, () => ({
      x: -16,
      y: -16,
      blur: 40,
      spread: -50,
      color: 'rgba(255, 255, 255, 0.999)',
      inset: false,
    })),
  });

  it('refuses one element that is larger than its cap and accepts a normal rich one', () => {
    expect(JSON.stringify(rich).length).toBeLessThan(LIMITS.styleElementBytes);
    expect(accepts(onCard(rich))).toBe(true);
    const huge = {
      ...heavy(4),
      border: { width: 8, style: 'dashed', color: 'rgba(255, 255, 255, 0.999)' },
      radius: { topLeft: 'pill', topRight: 'pill', bottomRight: 'pill', bottomLeft: 'pill' },
      filter: { blur: 20, brightness: 150, contrast: 150, saturate: 200, grayscale: 100 },
      transform: { rotate: -5, scale: 100 },
      glass: { blur: 24, saturation: 200, tint: '#FFFFFF', opacity: 90, highlight: true },
      animation: { preset: 'gradient_shift', duration: 30_000 },
      blend: 'color-dodge',
      opacity: 100,
    };
    expect(JSON.stringify(huge).length).toBeGreaterThan(LIMITS.styleElementBytes);
    expect(accepts(onImage(huge))).toBe(false);
    const trimmed = {
      ...huge,
      shadows: huge.shadows.slice(0, 1),
      border: undefined,
      radius: undefined,
    };
    expect(JSON.stringify(trimmed).length).toBeLessThan(LIMITS.styleElementBytes);
    expect(accepts(onImage(trimmed))).toBe(true);
  });

  it('refuses a site whose element styles together pass the site cap', () => {
    const site: { sections: Record<string, unknown>[] } = structuredClone(example);
    const element = { ...heavy(3), opacity: 90 };
    expect(JSON.stringify(element).length).toBeLessThan(LIMITS.styleElementBytes);
    const perSection = { section: element, background: element, title: element, button: element };
    const copies = Math.ceil(LIMITS.styleBytes / JSON.stringify(perSection).length) + 1;
    expect(copies).toBeLessThanOrEqual(site.sections.length);
    site.sections.slice(0, copies).forEach((section) => {
      section.style = perSection;
    });
    expect(siteSchema.safeParse(site).success).toBe(false);
    site.sections.slice(0, 1).forEach((section) => {
      section.style = perSection;
    });
    site.sections.slice(1).forEach((section) => {
      delete section.style;
    });
    expect(siteSchema.safeParse(site).success).toBe(true);
  });

  it('keeps the whole site under its own byte limit with a full style budget', () => {
    expect(LIMITS.styleBytes).toBeLessThan(LIMITS.siteBytes / 4);
  });
});

describe('old sites and the version step', () => {
  it('parse unchanged and carry no style', () => {
    const site = siteSchema.parse(structuredClone(example));
    expect(site).toEqual(example);
    expect(site.sections.every((section) => section.style === undefined)).toBe(true);
  });

  it.each([1, 2, 3, 4])('moves a version %s site to the current version untouched', (version) => {
    const old = { ...structuredClone(example), schemaVersion: version };
    const migrated = migrate(old);
    expect(migrated.schemaVersion).toBe(SITE_VERSION);
    expect(migrated).toEqual({ ...old, schemaVersion: SITE_VERSION });
  });

  it('keeps a style written at the current version through a round trip', () => {
    const written = withStyle(HERO, { title: { glass: rich.glass, opacity: 95 } });
    const migrated = migrate(written);
    expect(migrated.sections[HERO]?.style).toEqual({ title: { glass: rich.glass, opacity: 95 } });
    expect(migrate(JSON.parse(JSON.stringify(migrated)))).toEqual(migrated);
  });

  it('refuses a style inside a version the code does not know', () => {
    const newer = { ...(withStyle(HERO, { title: { opacity: 50 } }) as object), schemaVersion: 6 };
    expect(() => migrate(newer)).toThrow(new SiteError('NEWER_VERSION'));
    expect(isKnownVersion(SITE_VERSION)).toBe(true);
    expect(isKnownVersion(6)).toBe(false);
  });

  it('refuses an invalid style as an invalid site', () => {
    expect(() => migrate(withStyle(HERO, { title: { opacity: 500 } }))).toThrow(
      new SiteError('INVALID'),
    );
  });

  it('keeps the style in the published JSON', () => {
    const style = { title: { opacity: 50 } };
    const site = siteSchema.parse(withStyle(HERO, style));
    expect(publishedSite(site).sections[HERO]?.style).toEqual(style);
  });

  it('keeps part styles empty so the style is the only richer layer', () => {
    const site: { sections: Record<string, unknown>[] } = structuredClone(example);
    const first = site.sections[0];
    if (!first) throw new Error('fixture');
    first.partStyles = { title: { opacity: 50 } };
    expect(siteSchema.safeParse(site).success).toBe(false);
  });
});

describe('styleOverBudget', () => {
  const part = (size: number) => ({ style: { title: { note: 'x'.repeat(size) } } });

  it.each([[null], ['text'], [{}], [{ sections: 'none' }], [{ sections: [null, 4, {}] }]])(
    'is false for %j',
    (value) => {
      expect(styleOverBudget(value)).toBe(false);
    },
  );

  it('adds up the style of every section against the limit of the site', () => {
    expect(styleOverBudget({ sections: [part(16_000), part(16_000)] })).toBe(false);
    expect(styleOverBudget({ sections: [part(16_000), part(16_800)] })).toBe(true);
    expect(styleOverBudget({ sections: [part(40_000)] })).toBe(true);
  });
});

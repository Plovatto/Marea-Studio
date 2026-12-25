import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import { migrate } from '../migrations/index.ts';
import {
  collectFields,
  DECORATION_ANCHORS,
  DECORATION_COLORS,
  DECORATION_TAGS,
  decorationArtSchema,
  decorationAttributeHolds,
  decorationCanContain,
  decorationSchema,
  isDecorationTag,
  LIMITS,
  publishedSite,
  siteRulesHold,
  siteSchema,
} from '../src/index.ts';

type Json = Record<string, unknown>;

const bytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).byteLength;

const circle = { tag: 'circle', attrs: { cx: 50, cy: 50, r: 40, fill: 'accent' } };

const art = (...children: Json[]): Json => ({
  tag: 'svg',
  attrs: { viewBox: '0 0 100 100' },
  children: children.length > 0 ? children : [circle],
});

const entry = (overrides: Json = {}): Json => ({
  id: 'deco000001',
  anchor: 'corner-tl',
  size: 30,
  rotation: 0,
  opacity: 80,
  art: art(),
  ...overrides,
});

const holds = (value: unknown) => decorationSchema.safeParse(value).success;

const artHolds = (value: unknown) => decorationArtSchema.safeParse(value).success;

const withAttrs = (tag: string, attrs: Json): Json => ({ tag, attrs });

const inside = (child: Json) => art(child);

const rich = art(
  {
    tag: 'defs',
    attrs: {},
    children: [
      {
        tag: 'linearGradient',
        attrs: { id: 'warm', x1: 0, y1: 0, x2: 1, y2: 1, gradientUnits: 'objectBoundingBox' },
        children: [
          { tag: 'stop', attrs: { offset: 0, 'stop-color': 'accent' } },
          { tag: 'stop', attrs: { offset: 1, 'stop-color': 'accent2', 'stop-opacity': 0.5 } },
        ],
      },
      {
        tag: 'radialGradient',
        attrs: { id: 'glow', cx: 0.5, cy: 0.5, r: 0.5, fx: 0.5, fy: 0.5, spreadMethod: 'pad' },
        children: [{ tag: 'stop', attrs: { offset: 0.5, 'stop-color': 'page' } }],
      },
      {
        tag: 'clipPath',
        attrs: { id: 'round', clipPathUnits: 'userSpaceOnUse' },
        children: [{ tag: 'circle', attrs: { cx: 50, cy: 50, r: 45 } }],
      },
    ],
  },
  {
    tag: 'g',
    attrs: { transform: 'translate(5 5) rotate(10)', opacity: 0.9, 'clip-path': 'url(#round)' },
    children: [
      {
        tag: 'path',
        attrs: {
          d: 'M10 10 C 20 20, 40 20, 50 10 S 80 0 90 10 Q 95 50 90 90 T 10 90 A 5 5 0 0 1 10 10 H 20 V 30 Z',
          fill: 'url(#warm)',
          stroke: 'ink',
          'stroke-width': 2,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'bevel',
          'fill-rule': 'evenodd',
          'fill-opacity': 0.5,
          'stroke-opacity': 1,
        },
      },
      { tag: 'ellipse', attrs: { cx: 50, cy: 50, rx: 30, ry: 20, fill: 'url(#glow)' } },
      { tag: 'rect', attrs: { x: 1, y: 1, width: 10, height: 10, rx: 2, ry: 2, fill: 'page' } },
      { tag: 'line', attrs: { x1: 0, y1: 0, x2: 100, y2: 100, stroke: 'accent' } },
      { tag: 'polyline', attrs: { points: '0,0 10,10 20,0', fill: 'none', stroke: 'accent2' } },
      { tag: 'polygon', attrs: { points: '0 0 10 0 5 10' } },
    ],
  },
);

const FORBIDDEN_ELEMENTS = [
  'script',
  'foreignObject',
  'image',
  'use',
  'style',
  'animate',
  'animateTransform',
  'animateMotion',
  'set',
  'text',
  'tspan',
  'textPath',
  'a',
  'filter',
  'feGaussianBlur',
  'feImage',
  'mask',
  'pattern',
  'symbol',
  'marker',
  'switch',
  'title',
  'desc',
  'metadata',
  'iframe',
  'html',
  'body',
  'img',
  'video',
  'audio',
  'canvas',
  'object',
  'embed',
  'link',
  'meta',
  'svg',
  'SCRIPT',
  'Circle',
  'LINEARGRADIENT',
  '',
];

const FORBIDDEN_ATTRIBUTES = [
  'onclick',
  'onload',
  'onerror',
  'onmouseover',
  'onfocus',
  'onbegin',
  'onanimationend',
  'href',
  'xlink:href',
  'src',
  'srcdoc',
  'style',
  'class',
  'filter',
  'mask',
  'marker-end',
  'font-family',
  'xmlns',
  'xmlns:xlink',
  'data-x',
  'tabindex',
  'role',
  'aria-label',
  'title',
  'width',
  'height',
  'pointer-events',
  'visibility',
  'display',
  'cursor',
  'begin',
  'values',
  'to',
  'from',
  'constructor',
  'ID',
  'Fill',
  'Cx',
];

describe('what is allowed', () => {
  it('accepts a decoration that uses every element and attribute family', () => {
    expect(holds(entry({ art: rich }))).toBe(true);
  });

  it.each(DECORATION_ANCHORS)('accepts the anchor %s', (anchor) => {
    expect(holds(entry({ anchor, opacity: 40 }))).toBe(true);
  });

  it.each(DECORATION_COLORS)('accepts the theme color %s for fill, stroke and stop', (color) => {
    const stop = { tag: 'stop', attrs: { offset: 0, 'stop-color': color } };
    const gradient = { tag: 'linearGradient', attrs: { id: 'g' }, children: [stop] };
    const drawn = art(
      { tag: 'defs', attrs: {}, children: [gradient] },
      { tag: 'circle', attrs: { r: 5, fill: color, stroke: color } },
    );
    expect(artHolds(drawn)).toBe(true);
  });

  it('knows the closed lists', () => {
    expect(DECORATION_TAGS).toHaveLength(14);
    expect(isDecorationTag('path')).toBe(true);
    expect(isDecorationTag('script')).toBe(false);
    expect(decorationAttributeHolds('circle', 'r', 5)).toBe(true);
    expect(decorationAttributeHolds('circle', 'onclick', 'x')).toBe(false);
    expect(decorationCanContain('defs', 'clipPath')).toBe(true);
    expect(decorationCanContain('g', 'defs')).toBe(false);
  });
});

describe('forbidden elements', () => {
  it.each(FORBIDDEN_ELEMENTS)('refuses the element %j under svg', (tag) => {
    expect(artHolds(inside({ tag, attrs: {} }))).toBe(false);
  });

  it.each(['script', 'foreignObject', 'use', 'image', 'animate'])(
    'refuses %s nested deep inside a group',
    (tag) => {
      const nested = {
        tag: 'g',
        attrs: {},
        children: [{ tag: 'g', attrs: {}, children: [{ tag, attrs: {} }] }],
      };
      expect(artHolds(inside(nested))).toBe(false);
    },
  );

  it.each(['g', 'path', 'circle', 'rect', 'defs', 'stop', 'linearGradient'])(
    'refuses %s as the root',
    (tag) => {
      expect(artHolds({ tag, attrs: { viewBox: '0 0 10 10', d: 'M0 0', r: 1, id: 'a' } })).toBe(
        false,
      );
    },
  );

  it('refuses elements where they do not belong', () => {
    expect(artHolds(inside({ tag: 'stop', attrs: { offset: 0 } }))).toBe(false);
    expect(artHolds(inside({ tag: 'linearGradient', attrs: { id: 'a' } }))).toBe(false);
    expect(artHolds(inside({ tag: 'clipPath', attrs: { id: 'a' } }))).toBe(false);
    expect(artHolds(inside({ tag: 'g', attrs: {}, children: [{ tag: 'defs', attrs: {} }] }))).toBe(
      false,
    );
    expect(
      artHolds(
        inside({ tag: 'circle', attrs: { r: 1 }, children: [{ tag: 'circle', attrs: { r: 1 } }] }),
      ),
    ).toBe(false);
    expect(
      artHolds(
        inside({
          tag: 'defs',
          attrs: {},
          children: [
            {
              tag: 'linearGradient',
              attrs: { id: 'a' },
              children: [{ tag: 'circle', attrs: { r: 1 } }],
            },
          ],
        }),
      ),
    ).toBe(false);
  });

  it('refuses an unknown field next to tag and attrs', () => {
    expect(artHolds({ ...art(), html: '<script>' })).toBe(false);
    expect(artHolds(inside({ ...circle, text: 'x' }))).toBe(false);
  });
});

describe('forbidden attributes', () => {
  it.each(FORBIDDEN_ATTRIBUTES)('refuses the attribute %j on a circle', (name) => {
    const attrs = JSON.parse(`{ "r": 5, ${JSON.stringify(name)}: "x" }`) as Json;
    expect(artHolds(inside(withAttrs('circle', attrs)))).toBe(false);
  });

  it.each(['onload', 'onclick', 'href', 'style', 'xmlns', 'width', 'height', 'class'])(
    'refuses the attribute %s on the root svg',
    (name) => {
      const root = art();
      expect(artHolds({ ...root, attrs: { viewBox: '0 0 10 10', [name]: 'x' } })).toBe(false);
    },
  );

  it.each(['style', 'onclick', 'href', 'id', 'class'])(
    'refuses the attribute %s on a path and a group',
    (name) => {
      expect(artHolds(inside(withAttrs('path', { d: 'M0 0 L1 1', [name]: 'x' })))).toBe(false);
      expect(artHolds(inside(withAttrs('g', { [name]: 'x' })))).toBe(false);
    },
  );

  it('never stores a prototype key written as data', () => {
    const attrs = JSON.parse('{ "r": 5, "__proto__": { "polluted": true } }') as Json;
    const parsed = decorationArtSchema.safeParse(inside(withAttrs('circle', attrs)));
    const stored = parsed.success ? parsed.data.children?.[0]?.attrs : undefined;
    expect(stored === undefined || !Object.hasOwn(stored, '__proto__')).toBe(true);
    expect(Reflect.get(Object.prototype, 'polluted')).toBeUndefined();
    expect(Reflect.get(stored ?? {}, 'polluted')).toBeUndefined();
  });

  it('refuses a missing required attribute', () => {
    expect(artHolds({ tag: 'svg', attrs: {}, children: [circle] })).toBe(false);
    expect(artHolds(inside(withAttrs('circle', { cx: 1 })))).toBe(false);
    expect(artHolds(inside(withAttrs('path', { fill: 'none' })))).toBe(false);
    expect(artHolds(inside(withAttrs('rect', { width: 1 })))).toBe(false);
    expect(artHolds(inside(withAttrs('ellipse', { rx: 1 })))).toBe(false);
    expect(artHolds(inside(withAttrs('polygon', {})))).toBe(false);
    expect(
      artHolds(inside({ tag: 'defs', attrs: {}, children: [{ tag: 'clipPath', attrs: {} }] })),
    ).toBe(false);
  });
});

describe('forbidden values', () => {
  it.each([
    'url(https://evil.example/x.svg#a)',
    'url(data:image/svg+xml;base64,AAAA)',
    'url(#missing)',
    'url(#)',
    'url( #a)',
    'url(#a) red',
    'javascript:alert(1)',
    '#FF0000',
    '#f00',
    'red',
    'rgb(0,0,0)',
    'currentColor',
    'inherit',
    'Accent',
    ' accent',
    'accent ',
    '',
    5,
    null,
    true,
  ])('refuses the paint %j', (paint) => {
    expect(artHolds(inside(withAttrs('circle', { r: 5, fill: paint })))).toBe(false);
    expect(artHolds(inside(withAttrs('circle', { r: 5, stroke: paint })))).toBe(false);
  });

  it('refuses a stop color that is not a theme token', () => {
    const gradient = (color: unknown) =>
      inside({
        tag: 'defs',
        attrs: {},
        children: [
          {
            tag: 'linearGradient',
            attrs: { id: 'a' },
            children: [{ tag: 'stop', attrs: { offset: 0, 'stop-color': color } }],
          },
        ],
      });
    expect(artHolds(gradient('accent'))).toBe(true);
    expect(artHolds(gradient('none'))).toBe(false);
    expect(artHolds(gradient('#FFFFFF'))).toBe(false);
    expect(artHolds(gradient('url(#a)'))).toBe(false);
  });

  it.each([
    'translate(1) foo',
    'foo(1)',
    'matrix(1 0 0 1 0 0)',
    'translate()',
    'translate(1 2 3)',
    'rotate(1 2)',
    'scale(1 2 3)',
    'skewX(90)',
    'skewY(-90)',
    'translate(NaN)',
    'translate(1e999)',
    'translate(url(#a))',
    'translate(1) ; x',
    'rotate(10',
    '',
    'translate(1) translate(1) translate(1) translate(1) translate(1) translate(1) translate(1)',
    5,
  ])('refuses the transform %j', (transform) => {
    expect(artHolds(inside(withAttrs('g', { transform })))).toBe(false);
  });

  it.each([
    'translate(5)',
    'translate(5, 6)',
    'rotate(10 50 50)',
    'scale(2)',
    'skewX(89)',
    'skewY(-89)',
  ])('accepts the transform %s', (transform) => {
    expect(artHolds(inside(withAttrs('g', { transform })))).toBe(true);
  });

  it.each([
    '0 0 10',
    '0 0 10 10 5',
    '0 0 0 10',
    '0 0 10 0',
    '0 0 -5 10',
    '0 0 1 100000',
    '0 0 100000 1',
    '0 0 1 21',
    '0 0 21 1',
    'a b c d',
    '0 0 NaN 10',
    '0 0 1e999 10',
    '',
    5,
  ])('refuses the viewBox %j', (viewBox) => {
    expect(artHolds({ tag: 'svg', attrs: { viewBox }, children: [circle] })).toBe(false);
  });

  it.each(['0 0 10 10', '-5,-5,10,10', '0 0 100000 100000', '0 0 20 1', '0 0 1 20'])(
    'accepts the viewBox %s',
    (viewBox) => {
      expect(artHolds({ tag: 'svg', attrs: { viewBox }, children: [circle] })).toBe(true);
    },
  );

  it('refuses a preserveAspectRatio outside the list', () => {
    const root = (value: string) => ({
      tag: 'svg',
      attrs: { viewBox: '0 0 10 10', preserveAspectRatio: value },
      children: [circle],
    });
    expect(artHolds(root('xMidYMid meet'))).toBe(true);
    expect(artHolds(root('none'))).toBe(true);
    expect(artHolds(root('xMinYMin slice'))).toBe(false);
  });

  it('refuses an enumerated attribute outside its list', () => {
    expect(artHolds(inside(withAttrs('path', { d: 'M0 0 L1 1', 'stroke-linecap': 'round' })))).toBe(
      true,
    );
    expect(artHolds(inside(withAttrs('path', { d: 'M0 0 L1 1', 'stroke-linecap': 'arrow' })))).toBe(
      false,
    );
    expect(artHolds(inside(withAttrs('path', { d: 'M0 0 L1 1', 'stroke-linejoin': 'x' })))).toBe(
      false,
    );
    expect(artHolds(inside(withAttrs('path', { d: 'M0 0 L1 1', 'fill-rule': 'x' })))).toBe(false);
  });
});

describe('numbers', () => {
  const coordinate = LIMITS.decorationCoord;

  it.each([
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    '5',
    '1e999',
    null,
    undefined,
  ])('refuses %j as a number', (value) => {
    expect(artHolds(inside(withAttrs('circle', { r: value })))).toBe(false);
    expect(artHolds(inside(withAttrs('circle', { r: 5, cx: value })))).toBe(false);
  });

  it('keeps coordinates inside the limit and refuses one past it', () => {
    expect(
      artHolds(inside(withAttrs('circle', { r: coordinate, cx: coordinate, cy: -coordinate }))),
    ).toBe(true);
    expect(artHolds(inside(withAttrs('circle', { r: coordinate + 1 })))).toBe(false);
    expect(artHolds(inside(withAttrs('circle', { r: 1, cx: coordinate + 1 })))).toBe(false);
    expect(artHolds(inside(withAttrs('circle', { r: 1, cy: -coordinate - 1 })))).toBe(false);
  });

  it('refuses negative lengths and keeps zero', () => {
    expect(artHolds(inside(withAttrs('circle', { r: 0 })))).toBe(true);
    expect(artHolds(inside(withAttrs('circle', { r: -0.001 })))).toBe(false);
    expect(artHolds(inside(withAttrs('rect', { width: -1, height: 1 })))).toBe(false);
    expect(artHolds(inside(withAttrs('ellipse', { rx: 1, ry: -1 })))).toBe(false);
  });

  it('bounds the stroke width, the opacities and the stop offset', () => {
    const circleWith = (attrs: Json) => inside(withAttrs('circle', { r: 1, ...attrs }));
    expect(artHolds(circleWith({ 'stroke-width': 100 }))).toBe(true);
    expect(artHolds(circleWith({ 'stroke-width': 100.001 }))).toBe(false);
    expect(artHolds(circleWith({ 'stroke-width': -1 }))).toBe(false);
    for (const name of ['opacity', 'fill-opacity', 'stroke-opacity']) {
      expect(artHolds(circleWith({ [name]: 0 }))).toBe(true);
      expect(artHolds(circleWith({ [name]: 1 }))).toBe(true);
      expect(artHolds(circleWith({ [name]: 1.0001 }))).toBe(false);
      expect(artHolds(circleWith({ [name]: -0.0001 }))).toBe(false);
    }
    const stop = (offset: number) =>
      inside({
        tag: 'defs',
        attrs: {},
        children: [
          {
            tag: 'linearGradient',
            attrs: { id: 'a' },
            children: [{ tag: 'stop', attrs: { offset } }],
          },
        ],
      });
    expect(artHolds(stop(1))).toBe(true);
    expect(artHolds(stop(1.01))).toBe(false);
    expect(artHolds(stop(-0.01))).toBe(false);
  });
});

describe('path and points', () => {
  const pathHolds = (d: unknown) => artHolds(inside(withAttrs('path', { d })));

  it.each([
    'M0 0',
    'M0,0L10-5Z',
    'm0 0 l1 1 h5 v5 z',
    'M0 0 C1 1 2 2 3 3 4 4 5 5 6 6',
    'M0 0 A5 5 0 1 0 10 10',
    'M0 0 L.5.5',
    'M0 0 L1e2 -1E-2',
    'M0 0 Z Z',
  ])('accepts %s', (d) => {
    expect(pathHolds(d)).toBe(true);
  });

  it.each([
    '',
    ' ',
    'Z',
    'L1 1',
    '10 10',
    'M0',
    'M0 0 L1',
    'M0 0 L1 1 2',
    'M0 0 H',
    'M0 0 X 1 1',
    'M0 0 Z 5',
    'M0 0 L NaN 1',
    'M0 0 L 1e999 1',
    'M0 0 L 100001 1',
    'M0 0 L -100001 1',
    'M0 0 A5 5 0 2 0 10 10',
    'M0 0 A5 5 0 0 2 10 10',
    'M0 0 a5 5 0 0110 10',
    'M0 0 L 1 1 e',
    'M0 0 L 1 1 url(#a)',
    'M0 0 L 1 1; alert(1)',
    'M0 0 L 1 1 "',
    5,
    null,
  ])('refuses %j', (d) => {
    expect(pathHolds(d)).toBe(false);
  });

  it('accepts a path of exactly the limit and refuses one character more', () => {
    const exact = `M0 0${' '.repeat(LIMITS.decorationPath - 4)}`;
    expect(exact).toHaveLength(LIMITS.decorationPath);
    expect(pathHolds(exact)).toBe(true);
    expect(pathHolds(`${exact} `)).toBe(false);
  });

  it('reads only svg whitespace between numbers', () => {
    const gap = (code: number) => `M0 0${String.fromCharCode(code)}L1 1`;
    for (const code of [32, 9, 10, 13, 12]) expect(pathHolds(gap(code))).toBe(true);
    for (const code of [160, 11, 0x2028, 0x3000, 0xfeff]) expect(pathHolds(gap(code))).toBe(false);
  });

  const pointsHold = (points: unknown) => artHolds(inside(withAttrs('polygon', { points })));

  it.each(['0,0 1,1', '0 0 1 1 2 2', '0,0,1,1'])('accepts the points %s', (points) => {
    expect(pointsHold(points)).toBe(true);
  });

  it.each([
    '',
    '0 0',
    '0 0 1',
    '0 0 1 1 2',
    'a b c d',
    '0 0 1 NaN',
    '0 0 1 1e999',
    '0 0 1 100001',
    'M0 0 1 1',
    5,
  ])('refuses the points %j', (points) => {
    expect(pointsHold(points)).toBe(false);
  });

  it('keeps the number count at the limit', () => {
    const list = (count: number) => Array.from({ length: count }, () => '1').join(' ');
    expect(pointsHold(list(LIMITS.decorationNumbers))).toBe(true);
    expect(pointsHold(list(LIMITS.decorationNumbers + 2))).toBe(false);
  });
});

describe('shape of the tree', () => {
  const chain = (depth: number): Json => {
    let node: Json = { tag: 'circle', attrs: { r: 1 } };
    for (let level = 1; level < depth; level += 1) node = { tag: 'g', attrs: {}, children: [node] };
    return node;
  };

  it('keeps the depth at the limit and refuses one level more', () => {
    expect(artHolds(inside(chain(LIMITS.decorationDepth - 1)))).toBe(true);
    expect(artHolds(inside(chain(LIMITS.decorationDepth)))).toBe(false);
  });

  it('refuses a very deep tree without exhausting the stack', () => {
    expect(artHolds(inside(chain(5000)))).toBe(false);
  });

  it('keeps the element count at the limit and refuses one more', () => {
    const many = (count: number) => art(...Array.from({ length: count }, () => circle));
    expect(artHolds(many(LIMITS.decorationNodes - 1))).toBe(true);
    expect(artHolds(many(LIMITS.decorationNodes))).toBe(false);
  });
});

describe('ids and references', () => {
  const gradient = (id: string, tag = 'linearGradient') => ({
    tag,
    attrs: { id },
    children: [{ tag: 'stop', attrs: { offset: 0, 'stop-color': 'accent' } }],
  });
  const defs = (...children: Json[]) => ({ tag: 'defs', attrs: {}, children });
  const painted = (fill: string) => withAttrs('circle', { r: 5, fill });

  it('resolves a reference to a gradient of the same drawing', () => {
    expect(artHolds(art(defs(gradient('a')), painted('url(#a)')))).toBe(true);
    expect(artHolds(art(defs(gradient('a', 'radialGradient')), painted('url(#a)')))).toBe(true);
  });

  it('refuses a reference that points nowhere', () => {
    expect(artHolds(art(painted('url(#a)')))).toBe(false);
    expect(artHolds(art(defs(gradient('a')), painted('url(#b)')))).toBe(false);
  });

  it('refuses a paint that points to a clip path and a clip that points to a gradient', () => {
    const clip = {
      tag: 'clipPath',
      attrs: { id: 'c' },
      children: [{ tag: 'circle', attrs: { r: 1 } }],
    };
    expect(artHolds(art(defs(clip), painted('url(#c)')))).toBe(false);
    expect(artHolds(art(defs(clip), withAttrs('circle', { r: 1, 'clip-path': 'url(#c)' })))).toBe(
      true,
    );
    expect(
      artHolds(art(defs(gradient('a')), withAttrs('circle', { r: 1, 'clip-path': 'url(#a)' }))),
    ).toBe(false);
    expect(artHolds(art(withAttrs('circle', { r: 1, 'clip-path': 'url(#c)' })))).toBe(false);
  });

  it('refuses a clip path that clips its own shapes', () => {
    const clip = {
      tag: 'clipPath',
      attrs: { id: 'c' },
      children: [{ tag: 'circle', attrs: { r: 1, 'clip-path': 'url(#c)' } }],
    };
    expect(artHolds(art(defs(clip), circle))).toBe(false);
  });

  it('refuses a repeated id and an id that is not a plain lowercase name', () => {
    expect(artHolds(art(defs(gradient('a'), gradient('a', 'radialGradient'))))).toBe(false);
    for (const id of ['A', '1a', 'a_b', 'a b', 'a.b', '', 'a'.repeat(25), '-a', 'a)']) {
      expect(artHolds(art(defs(gradient(id))))).toBe(false);
    }
    expect(artHolds(art(defs(gradient('a'.repeat(24)))))).toBe(true);
  });
});

describe('placement fields', () => {
  it.each([
    ['size', LIMITS.decorationSizeMin, true],
    ['size', LIMITS.decorationSizeMin - 1, false],
    ['size', LIMITS.decorationSize, true],
    ['size', LIMITS.decorationSize + 1, false],
    ['size', 50.5, false],
    ['rotation', -LIMITS.decorationRotation, true],
    ['rotation', -LIMITS.decorationRotation - 1, false],
    ['rotation', LIMITS.decorationRotation, true],
    ['rotation', LIMITS.decorationRotation + 1, false],
    ['rotation', 0.5, false],
    ['opacity', LIMITS.decorationOpacityMin, true],
    ['opacity', LIMITS.decorationOpacityMin - 1, false],
    ['opacity', 100, true],
    ['opacity', 101, false],
    ['opacity', 50.5, false],
    ['size', Number.NaN, false],
    ['rotation', Number.POSITIVE_INFINITY, false],
    ['size', '30', false],
  ] as const)('%s = %j holds: %s', (field, value, expected) => {
    expect(holds(entry({ [field]: value }))).toBe(expected);
  });

  it('refuses an unknown anchor, an unknown field, a bad id and a missing field', () => {
    expect(holds(entry({ anchor: 'center' }))).toBe(false);
    expect(holds(entry({ anchor: 'Corner-tl' }))).toBe(false);
    expect(holds(entry({ extra: 1 }))).toBe(false);
    expect(holds(entry({ id: 'short' }))).toBe(false);
    expect(holds(entry({ id: 'UPPERCASE01' }))).toBe(false);
    for (const field of ['id', 'anchor', 'size', 'rotation', 'opacity', 'art']) {
      const { [field]: removed, ...rest } = entry();
      expect(removed).toBeDefined();
      expect(holds(rest)).toBe(false);
    }
  });

  it('keeps the art faint behind the title so the title stays readable', () => {
    const behind = (opacity: number) => holds(entry({ anchor: 'behind-title', opacity }));
    expect(behind(LIMITS.decorationTitleOpacity)).toBe(true);
    expect(behind(LIMITS.decorationTitleOpacity + 1)).toBe(false);
    expect(holds(entry({ anchor: 'corner-tl', opacity: 100 }))).toBe(true);
  });
});

const BASE_TRANSFORM = 'rotate(0)';
const PADDED_CIRCLES = 62;
const PADDED_PATH = 'M0 0';

function padded(target: number, id = 'deco000001', circles = PADDED_CIRCLES): Json {
  const shapes = Array.from({ length: circles }, () =>
    withAttrs('circle', { r: 1, transform: BASE_TRANSFORM }),
  );
  const line = withAttrs('path', { d: PADDED_PATH });
  const make = () => entry({ id, art: art(line, ...shapes) });
  let missing = target - bytes(make());
  for (const shape of shapes) {
    const room = Math.max(0, Math.min(missing, 200 - BASE_TRANSFORM.length));
    shape.attrs = { r: 1, transform: `${BASE_TRANSFORM}${' '.repeat(room)}` };
    missing -= room;
  }
  const room = Math.max(0, Math.min(missing, LIMITS.decorationPathTotal / 4 - PADDED_PATH.length));
  line.attrs = { d: `${PADDED_PATH}${' '.repeat(room)}` };
  return make();
}

describe('size of one decoration', () => {
  it('accepts exactly 20 KB and refuses one byte more', () => {
    const exact = padded(LIMITS.decorationBytes, 'deco000001', 100);
    expect(bytes(exact)).toBe(LIMITS.decorationBytes);
    expect(holds(exact)).toBe(true);
    const over = padded(LIMITS.decorationBytes + 1, 'deco000001', 100);
    expect(bytes(over)).toBe(LIMITS.decorationBytes + 1);
    expect(holds(over)).toBe(false);
  });
});

interface Raw {
  sections: Json[];
}

function siteWith(...placed: [number, Json[]][]): Raw {
  const site: Raw = structuredClone(example);
  for (const [index, list] of placed) {
    const target = site.sections[index];
    if (!target) throw new Error('fixture');
    target.decorations = list;
  }
  return site;
}

const ids = (count: number, from = 0) =>
  Array.from({ length: count }, (_, index) => `deco${String(from + index).padStart(6, '0')}`);

describe('decorations inside a site', () => {
  it('parses without decorations and keeps old sites untouched', () => {
    const parsed = siteSchema.parse(structuredClone(example));
    expect(parsed.sections.every((section) => section.decorations === undefined)).toBe(true);
    expect(parsed).toEqual(example);
  });

  it('keeps decorations through a round trip and in the published copy', () => {
    const raw = siteWith([0, [entry()]], [1, [entry({ id: 'deco000002', anchor: 'between' })]]);
    const migrated = migrate(raw);
    expect(migrated.sections[0]?.decorations).toHaveLength(1);
    expect(migrate(JSON.parse(JSON.stringify(migrated)))).toEqual(migrated);
    const published = publishedSite(siteSchema.parse(raw));
    expect(published.sections[0]?.decorations).toEqual(migrated.sections[0]?.decorations);
    expect(published.sections[1]?.decorations).toEqual(migrated.sections[1]?.decorations);
  });

  it('allows 12 decorations on the page and refuses 13', () => {
    const all = ids(LIMITS.decorationsPerPage + 1).map((id) => entry({ id }));
    const twelve = siteWith([0, all.slice(0, 7)], [1, all.slice(7, 12)]);
    expect(siteSchema.safeParse(twelve).success).toBe(true);
    expect(siteRulesHold(siteSchema.parse(twelve))).toBe(true);
    const thirteen = siteWith([0, all.slice(0, 7)], [1, all.slice(7, 12)], [2, all.slice(12)]);
    expect(siteSchema.safeParse(thirteen).success).toBe(false);
  });

  it('refuses 13 decorations in one section', () => {
    const all = ids(LIMITS.decorationsPerPage + 1).map((id) => entry({ id }));
    expect(siteSchema.safeParse(siteWith([0, all])).success).toBe(false);
    expect(siteSchema.safeParse(siteWith([0, all.slice(0, 12)])).success).toBe(true);
  });

  it('refuses a repeated id inside a section and across sections', () => {
    expect(siteSchema.safeParse(siteWith([0, [entry(), entry()]])).success).toBe(false);
    expect(siteSchema.safeParse(siteWith([0, [entry()]], [1, [entry()]])).success).toBe(false);
  });

  it('allows 64 KB of art in total and refuses one byte more', () => {
    const each = LIMITS.decorationBytesTotal / 4;
    const all = ids(4).map((id) => padded(each, id));
    const place = (list: Json[]) => siteWith([0, list.slice(0, 2)], [1, list.slice(2)]);
    expect(all.reduce((sum, item) => sum + bytes(item), 0)).toBe(LIMITS.decorationBytesTotal);
    expect(siteSchema.safeParse(place(all)).success).toBe(true);
    expect(() => migrate(place(all))).not.toThrow();
    const over = [...all.slice(0, 3), padded(each + 1, ids(4)[3])];
    expect(siteSchema.safeParse(place(over)).success).toBe(false);
    expect(() => migrate(place(over))).toThrow();
  });

  it('allows 256 elements on the page and refuses one more', () => {
    const shapes = (count: number) =>
      Array.from({ length: count }, () => withAttrs('circle', { r: 1 }));
    const drawn = (index: number, count: number) =>
      entry({ id: `deco0000${String(index).padStart(2, '0')}`, art: art(...shapes(count)) });
    const full = [drawn(0, 63), drawn(1, 63), drawn(2, 63), drawn(3, 63)];
    const place = (list: Json[]) => siteWith([0, list.slice(0, 2)], [1, list.slice(2)]);
    expect(LIMITS.decorationNodesTotal).toBe(256);
    expect(siteSchema.safeParse(place(full)).success).toBe(true);
    const over = [...full.slice(0, 3), drawn(3, 64)];
    expect(siteSchema.safeParse(place(over)).success).toBe(false);
  });

  it('allows 8000 characters of path data on the page and refuses one more', () => {
    const chunk = (index: number, length: number) =>
      entry({
        id: `deco0000${String(index).padStart(2, '0')}`,
        art: art(withAttrs('path', { d: `M0 0${' '.repeat(length - 4)}` })),
      });
    const four = Array.from({ length: 4 }, (_, index) =>
      chunk(index, LIMITS.decorationPathTotal / 4),
    );
    const fits = siteWith([0, four.slice(0, 2)], [1, four.slice(2)]);
    expect(siteSchema.safeParse(fits).success).toBe(true);
    const over = [...four.slice(0, 3), chunk(3, LIMITS.decorationPathTotal / 4 + 1)];
    expect(siteSchema.safeParse(siteWith([0, over.slice(0, 3)], [1, over.slice(3)])).success).toBe(
      false,
    );
    const points = entry({
      id: 'deco000099',
      art: art(withAttrs('polygon', { points: '0 0 1 1' })),
    });
    const withPoints = [...four.slice(0, 3), chunk(3, LIMITS.decorationPathTotal / 4 - 7), points];
    expect(
      siteSchema.safeParse(siteWith([0, withPoints.slice(0, 3)], [1, withPoints.slice(3)])).success,
    ).toBe(true);
    const tooMany = [...four.slice(0, 3), chunk(3, LIMITS.decorationPathTotal / 4 - 6), points];
    expect(
      siteSchema.safeParse(siteWith([0, tooMany.slice(0, 3)], [1, tooMany.slice(3)])).success,
    ).toBe(false);
  });

  const nested = (levels: number): Json => ({
    tag: 'g',
    attrs: {},
    children: levels > 0 ? [nested(levels - 1)] : 'x',
  });

  it.each([
    ['null', null],
    ['an empty object', {}],
    ['a list', []],
    ['a number', 5],
    ['missing', undefined],
    ['children that are not a list', { tag: 'svg', attrs: { viewBox: '0 0 1 1' }, children: 5 }],
    [
      'children that are not objects',
      { tag: 'svg', attrs: { viewBox: '0 0 1 1' }, children: [1, null, 'x'] },
    ],
    ['attrs that are a list', { tag: 'svg', attrs: [], children: [] }],
    [
      'a tree deeper than any limit with a broken leaf',
      { tag: 'svg', attrs: { viewBox: '0 0 1 1' }, children: [nested(8)] },
    ],
  ])('refuses art that is %s without throwing, even inside a whole site', (_name, bad) => {
    const placed = entry({ art: bad });
    expect(() => siteSchema.safeParse(siteWith([0, [placed]]))).not.toThrow();
    expect(siteSchema.safeParse(siteWith([0, [placed]])).success).toBe(false);
    expect(() => migrate(siteWith([0, [placed]]))).toThrow();
    expect(() => decorationSchema.safeParse(placed)).not.toThrow();
  });

  it('refuses a decoration with a forbidden element inside a site', () => {
    const hostile = entry({ art: art({ tag: 'script', attrs: {} }) });
    expect(siteSchema.safeParse(siteWith([0, [hostile]])).success).toBe(false);
    expect(() => migrate(siteWith([0, [hostile]]))).toThrow();
  });

  it('never offers the art to the translation', () => {
    const plain = collectFields(siteSchema.parse(structuredClone(example)), []);
    const drawn = collectFields(
      siteSchema.parse(siteWith([0, [entry({ art: rich })]], [1, [entry({ id: 'deco000002' })]])),
      [],
    );
    expect(drawn).toEqual(plain);
  });
});

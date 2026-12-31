import { sectionStyleSchema, STYLE_RANGES, type StyleFill } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { defaultSite } from '../../../sites/default-site.ts';
import {
  addStop,
  FILL_TYPES,
  fillOfType,
  patchStop,
  removeStop,
  stopBounds,
  stopsIn,
  withAngle,
  withCenter,
  withShape,
  withStops,
} from './element-style-fill.ts';
import { colorParts, composeColor } from './element-style-color.ts';

const { theme } = defaultSite('Loja', 'en');

const valid = (fill: StyleFill) =>
  sectionStyleSchema.safeParse({ section: { background: [fill] } }).success;

describe('fillOfType', () => {
  it.each(FILL_TYPES)('builds a valid %s layer from nothing', (type) => {
    expect(valid(fillOfType(type, undefined, theme))).toBe(true);
  });

  it.each(FILL_TYPES.flatMap((from) => FILL_TYPES.map((to) => [from, to] as const)))(
    'turns %s into %s and stays valid',
    (from, to) => {
      const start = fillOfType(from, undefined, theme);
      expect(valid(fillOfType(to, start, theme))).toBe(true);
    },
  );

  it('uses the colors of the theme for a first gradient', () => {
    const fill = fillOfType('linear', undefined, theme);
    expect(stopsIn(fill).map((stop) => stop.color)).toEqual([theme.accent, theme.accent2]);
  });

  it('keeps the stops, the angle and the center when the kind changes', () => {
    const conic: StyleFill = {
      type: 'conic',
      angle: 200,
      x: 20,
      y: 80,
      stops: [
        { color: '#111111', position: 10 },
        { color: '#222222', position: 20 },
        { color: '#333333', position: 90 },
      ],
    };

    expect(fillOfType('linear', conic, theme)).toEqual({
      type: 'linear',
      angle: 200,
      stops: conic.stops,
    });
    expect(fillOfType('radial', conic, theme)).toMatchObject({ x: 20, y: 80, stops: conic.stops });
  });

  it('keeps the first color when a solid layer becomes a gradient and back', () => {
    const solid = fillOfType('solid', undefined, theme);
    const gradient = fillOfType('linear', { type: 'solid', color: '#ABCDEF' }, theme);

    expect(solid).toEqual({ type: 'solid', color: theme.accent });
    expect(stopsIn(gradient)[0]?.color).toBe('#ABCDEF');
    expect(fillOfType('solid', gradient, theme)).toEqual({ type: 'solid', color: '#ABCDEF' });
  });
});

describe('stops', () => {
  const two = stopsIn(fillOfType('linear', undefined, theme));

  it('adds a stop between the last two until the maximum', () => {
    let stops = two;
    for (let count = two.length; count < STYLE_RANGES.stops.max; count += 1) {
      stops = addStop(stops);
      expect(stops).toHaveLength(count + 1);
    }
    expect(addStop(stops)).toBe(stops);
    expect(valid(withStops(fillOfType('linear', undefined, theme), stops))).toBe(true);
  });

  it('removes a stop until the minimum', () => {
    const three = addStop(two);

    expect(removeStop(three, 1)).toHaveLength(2);
    expect(removeStop(two, 0)).toBe(two);
  });

  it('bounds a stop by its neighbours so the order never breaks', () => {
    const stops = patchStop(addStop(two), 1, { position: 40 });

    expect(stopBounds(stops, 0)).toEqual({ min: 0, max: 40 });
    expect(stopBounds(stops, 1)).toEqual({ min: 0, max: 100 });
    expect(stopBounds(stops, 2)).toEqual({ min: 40, max: 100 });
    const { min, max } = stopBounds(stops, 1);
    const fill = (position: number) =>
      withStops(fillOfType('linear', undefined, theme), patchStop(stops, 1, { position }));
    expect([valid(fill(min)), valid(fill(max))]).toEqual([true, true]);
    const tight = patchStop(stops, 2, { position: 60 });
    expect(stopBounds(tight, 1)).toEqual({ min: 0, max: 60 });
  });
});

describe('field writers', () => {
  it('write only where the layer has the field', () => {
    const solid = fillOfType('solid', undefined, theme);
    const radial = fillOfType('radial', undefined, theme);

    expect(withAngle(solid, 10)).toBe(solid);
    expect(withAngle(radial, 10)).toBe(radial);
    expect(withShape(solid, 'ellipse')).toBe(solid);
    expect(withCenter(solid, 'x', 3)).toBe(solid);
    expect(withShape(radial, 'ellipse')).toMatchObject({ shape: 'ellipse' });
    expect(withCenter(radial, 'y', 3)).toMatchObject({ y: 3 });
    expect(withAngle(fillOfType('conic', undefined, theme), 12)).toMatchObject({ angle: 12 });
  });
});

describe('colors with transparency', () => {
  it('reads a hex color and a translucent one', () => {
    expect(colorParts('#ff8800')).toEqual({ hex: '#FF8800', alpha: 100 });
    expect(colorParts('rgba(255, 136, 0, 0.35)')).toEqual({ hex: '#FF8800', alpha: 35 });
    expect(colorParts('rgba(0, 0, 0, 0)')).toEqual({ hex: '#000000', alpha: 0 });
  });

  it('writes a color the schema accepts at every opacity', () => {
    for (let alpha = 0; alpha <= 100; alpha += 1) {
      const color = composeColor('#12AB9F', alpha);
      expect(colorParts(color)).toEqual({ hex: '#12AB9F', alpha });
      expect(
        sectionStyleSchema.safeParse({ section: { background: [{ type: 'solid', color }] } })
          .success,
      ).toBe(true);
    }
    expect(composeColor('#12ab9f', 100)).toBe('#12AB9F');
  });
});

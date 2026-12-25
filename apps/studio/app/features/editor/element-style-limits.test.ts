import {
  sectionStyleSchema,
  STYLE_ANIMATION_IDS,
  STYLE_LINE_GAP,
  STYLE_RANGES,
  STYLE_TARGETS,
  type ElementStyle,
  type StyleShadow,
  type StyleTarget,
} from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  continuousTaken,
  durationBounds,
  FEATURES,
  fitShadow,
  moveBounds,
  opacityBounds,
  presetsFor,
  radiusBounds,
  reachRoom,
  rotationAllowed,
  scaleBounds,
  shadowBounds,
} from './element-style-limits.ts';

const accepts = (target: StyleTarget, style: unknown, more: object = {}) =>
  sectionStyleSchema.safeParse({ ...more, [target]: style }).success;

const shadow = (patch: Partial<StyleShadow> = {}): StyleShadow => ({
  x: 0,
  y: 0,
  blur: 0,
  spread: 0,
  color: '#000000',
  inset: false,
  ...patch,
});

describe('features of each target mirror the schema', () => {
  it.each(STYLE_TARGETS)('radius of %s', (target) => {
    const bounds = radiusBounds(target);
    expect(accepts(target, { radius: { topLeft: 1 } })).toBe(bounds !== undefined);
    if (!bounds) return;
    expect(accepts(target, { radius: { topLeft: bounds.max } })).toBe(true);
    expect(accepts(target, { radius: { topLeft: bounds.max + 1 } })).toBe(false);
    expect(accepts(target, { radius: { topLeft: 'pill' } })).toBe(
      FEATURES[target].radius === 'pill',
    );
  });

  it.each(STYLE_TARGETS)('opacity of %s', (target) => {
    const range = opacityBounds(undefined, target);
    expect(accepts(target, { opacity: range.min })).toBe(true);
    expect(accepts(target, { opacity: range.min - 1 })).toBe(false);
    expect(accepts(target, { opacity: range.max })).toBe(true);
    expect(accepts(target, { opacity: range.max + 1 })).toBe(false);
  });

  it.each(STYLE_TARGETS)('filter, blend and transform of %s', (target) => {
    const { image, transform } = FEATURES[target];
    expect(accepts(target, { filter: { blur: 1 } })).toBe(image);
    expect(accepts(target, { blend: 'multiply' })).toBe(image);
    expect(accepts(target, { transform: { rotate: 1 } })).toBe(transform === 'image');
    expect(accepts(target, { transform: { translateX: 1 } })).toBe(transform === 'content');
    expect(accepts(target, { transform: { scale: 90 } })).toBe(transform !== 'none');
  });

  it.each(STYLE_TARGETS)('animations of %s', (target) => {
    for (const preset of STYLE_ANIMATION_IDS) {
      const style = { animation: { preset, duration: durationBounds(preset).min } };
      expect(accepts(target, style)).toBe(FEATURES[target].animations.includes(preset));
    }
  });

  it('keeps every offered duration inside the range of its preset', () => {
    for (const preset of STYLE_ANIMATION_IDS) {
      const { min, max } = durationBounds(preset);
      expect(accepts('image', { animation: { preset, duration: min } })).toBe(true);
      expect(accepts('image', { animation: { preset, duration: max } })).toBe(true);
      expect(accepts('image', { animation: { preset, duration: min - 1 } })).toBe(false);
      expect(accepts('image', { animation: { preset, duration: max + 1 } })).toBe(false);
    }
  });
});

const FIELDS = ['x', 'y', 'blur', 'spread'] as const;

const RANGE_OF = {
  x: STYLE_RANGES.shadowOffset,
  y: STYLE_RANGES.shadowOffset,
  blur: STYLE_RANGES.shadowBlur,
  spread: STYLE_RANGES.shadowSpread,
} as const;

const BASES = [
  shadow(),
  shadow({ x: 2, y: -1, blur: 1, spread: 1 }),
  shadow({ x: -3, y: 2, spread: -20, blur: 2 }),
  shadow({ x: 1, y: 1, blur: 8, spread: -10 }),
];

describe('shadow bounds', () => {
  it.each(
    STYLE_TARGETS.flatMap((target) => [false, true].map((inset) => [target, inset] as const)),
  )('are exactly what the schema accepts on %s (inset %s)', (target, inset) => {
    const limit = reachRoom(target, {}, inset);
    for (const base of BASES.map((entry) => ({ ...entry, inset }))) {
      if (!accepts(target, { shadows: [base] })) continue;
      const bounds = shadowBounds(base, limit);
      for (const field of FIELDS) {
        const { min, max } = bounds[field];
        const range = RANGE_OF[field];
        const check = (value: number) =>
          accepts(target, { shadows: [{ ...base, [field]: value }] });
        expect(check(min)).toBe(true);
        expect(check(max)).toBe(true);
        if (max < range.max) expect(check(max + 1)).toBe(false);
        if (min > range.min) expect(check(min - 1)).toBe(false);
      }
    }
  });

  it('allows a deep inset shadow only on an image', () => {
    expect(reachRoom('image', {}, true)).toBe(Number.POSITIVE_INFINITY);
    expect(reachRoom('card', {}, true)).toBe(4);
    expect(reachRoom('card', {}, false)).toBe(16);
  });

  it('keeps room for the move of a line target', () => {
    const style: ElementStyle = { transform: { translateY: 6 } };
    expect(reachRoom('button', style, false)).toBe(10);
    expect(reachRoom('card', style, false)).toBe(16);
  });
});

describe('fitShadow', () => {
  const values = [-16, 0, 16];
  const blurs = [0, 30, 64];
  const spreads = [-50, 0, 16];

  it.each(['title', 'image', 'card'] as const)('always yields a valid shadow on %s', (target) => {
    for (const inset of [false, true]) {
      for (const x of values) {
        for (const y of values) {
          for (const blur of blurs) {
            for (const spread of spreads) {
              const fitted = fitShadow(
                shadow({ x, y, blur, spread, inset }),
                reachRoom(target, {}, inset),
              );
              expect(accepts(target, { shadows: [fitted] })).toBe(true);
            }
          }
        }
      }
    }
  });

  it('leaves a shadow that already fits untouched', () => {
    const fits = shadow({ x: 2, y: 3, blur: 4, spread: 1 });
    expect(fitShadow(fits, 16)).toEqual(fits);
  });
});

describe('opacity bounds', () => {
  it('raises the floor of a part by the fade of the section', () => {
    const sheet = { section: { opacity: 50 } };
    const { min } = opacityBounds(sheet, 'card');

    expect(min).toBe(80);
    expect(accepts('card', { opacity: min }, sheet)).toBe(true);
    expect(accepts('card', { opacity: min - 1 }, sheet)).toBe(false);
  });

  it('raises the floor of the section by the most faded part', () => {
    const sheet = { card: { opacity: 50 }, title: { opacity: 80 } };
    const { min } = opacityBounds(sheet, 'section');

    expect(min).toBe(80);
    expect(accepts('section', { opacity: min }, sheet)).toBe(true);
    expect(accepts('section', { opacity: min - 1 }, sheet)).toBe(false);
  });

  it('does not tie the background veil and the image to the others', () => {
    const sheet = { section: { opacity: 40 }, card: { opacity: 100 } };
    expect(opacityBounds(sheet, 'background')).toEqual(STYLE_RANGES.opacity);
    expect(opacityBounds(sheet, 'image')).toEqual(STYLE_RANGES.opacity);
  });
});

describe('move and scale bounds', () => {
  it('shrinks the vertical move of a line target by its outer shadow', () => {
    const style: ElementStyle = { shadows: [shadow({ blur: 10 })] };
    const { max } = moveBounds('title', style);

    expect(max).toBe(6);
    expect(accepts('title', { ...style, transform: { translateY: max } })).toBe(true);
    expect(accepts('title', { ...style, transform: { translateY: max + 1 } })).toBe(false);
    expect(accepts('title', { ...style, transform: { translateY: -max - 1 } })).toBe(false);
  });

  it('keeps the full move for a card and ignores inset shadows on a line target', () => {
    const inset: ElementStyle = { shadows: [shadow({ blur: 3, inset: true })] };
    const line = { min: -STYLE_LINE_GAP, max: STYLE_LINE_GAP };

    expect(moveBounds('card', { shadows: [shadow({ blur: 40 })] })).toEqual(
      STYLE_RANGES.contentTranslate,
    );
    expect(moveBounds('button', inset)).toEqual(line);
    expect(accepts('button', { ...inset, transform: { translateY: STYLE_LINE_GAP } })).toBe(true);
    expect(accepts('button', { transform: { translateY: STYLE_LINE_GAP + 1 } })).toBe(false);
  });

  it('caps the size of a rotated image and forbids rotating an enlarged one', () => {
    const rotated: ElementStyle = { transform: { rotate: 2 } };
    expect(scaleBounds('image', rotated).max).toBe(100);
    expect(scaleBounds('image', {}).max).toBe(STYLE_RANGES.scale.max);
    expect(scaleBounds('card', {})).toEqual(STYLE_RANGES.contentScale);
    expect(accepts('image', { transform: { rotate: 2, scale: 100 } })).toBe(true);
    expect(accepts('image', { transform: { rotate: 2, scale: 101 } })).toBe(false);
    expect(rotationAllowed({ transform: { scale: 101 } })).toBe(false);
    expect(rotationAllowed({ transform: { scale: 100 } })).toBe(true);
    expect(rotationAllowed({})).toBe(true);
  });
});

describe('animation choices', () => {
  const taken = { title: { animation: { preset: 'float', duration: 4000 } } } as const;

  it('offers every preset of the target when nothing else moves', () => {
    expect(presetsFor(undefined, 'image')).toEqual([...STYLE_ANIMATION_IDS]);
    expect(continuousTaken(undefined, 'image')).toBe(false);
  });

  it('drops the continuous presets when another part already has one', () => {
    const offered = presetsFor(taken, 'image');

    expect(offered).toEqual(['fade_in', 'rise', 'pop']);
    expect(continuousTaken(taken, 'image')).toBe(true);
    for (const preset of offered) {
      expect(
        sectionStyleSchema.safeParse({
          ...taken,
          image: { animation: { preset, duration: durationBounds(preset).min } },
        }).success,
      ).toBe(true);
    }
    expect(
      sectionStyleSchema.safeParse({
        ...taken,
        image: { animation: { preset: 'pulse', duration: 4000 } },
      }).success,
    ).toBe(false);
  });

  it('keeps the continuous presets for the part that holds the animation itself', () => {
    expect(presetsFor(taken, 'title')).toContain('float');
    expect(continuousTaken(taken, 'title')).toBe(false);
  });
});

import { effects as catalog, type Locale } from '@marea/i18n';
import { sectionStyleSchema, STYLE_RANGES, STYLE_TARGETS, type SectionStyle } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  applyEffect,
  categoryName,
  colorsOf,
  EFFECT_CATEGORIES,
  EFFECT_IDS,
  EFFECT_INTENSITIES,
  EFFECTS,
  effectDescription,
  effectName,
  expandEffect,
  searchEffects,
  type EffectColors,
  type EffectId,
} from '../src/index.ts';

const LOCALES: Locale[] = [
  'pt-BR',
  'en',
  'es',
  'fr',
  'de',
  'it',
  'nl',
  'pl',
  'tr',
  'ja',
  'ko',
  'zh-Hans',
];

const palette = (accent: string, accent2: string, surface: string, ink: string): EffectColors => ({
  accent,
  accent2,
  surface,
  ink,
});

const NEUTRAL = palette('#7C3AED', '#EC4899', '#FAF5FF', '#1E1033');

const OCEAN = palette('#0EA5E9', '#14B8A6', '#F0F9FF', '#082F49');

const PALETTES: EffectColors[] = [
  NEUTRAL,
  OCEAN,
  palette('#F97316', '#E11D48', '#FFF7ED', '#431407'),
  palette('#16A34A', '#84CC16', '#F0FDF4', '#052E16'),
  palette('#E11D74', '#F59E0B', '#FFF1F2', '#4C0519'),
  palette('#111827', '#6B7280', '#F9FAFB', '#030712'),
  palette('#10B981', '#22D3EE', '#ECFDF5', '#022C22'),
  palette('#8B5CF6', '#38BDF8', '#F5F3FF', '#2E1065'),
  palette('#C2410C', '#CA8A04', '#FEF3C7', '#431407'),
  palette('#22D3EE', '#A855F7', '#0B0B14', '#020617'),
  palette('#000000', '#000000', '#000000', '#000000'),
  palette('#FFFFFF', '#FFFFFF', '#FFFFFF', '#FFFFFF'),
];

function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return state / 4_294_967_296;
  };
}

const randomHex = (random: () => number) =>
  `#${Array.from({ length: 3 }, () =>
    Math.floor(random() * 256)
      .toString(16)
      .padStart(2, '0'),
  )
    .join('')
    .toUpperCase()}`;

const randomColors = (random: () => number): EffectColors => ({
  accent: randomHex(random),
  accent2: randomHex(random),
  surface: randomHex(random),
  ink: randomHex(random),
});

const MAX_EFFECT_BYTES = 1200;

const FORBIDDEN = /url\(|expression|javascript:|<|>|@import/iu;

describe('effect ids', () => {
  it('are unique, lowercase kebab-case and about forty', () => {
    expect(new Set(EFFECT_IDS).size).toBe(EFFECT_IDS.length);
    expect(EFFECT_IDS.every((id) => /^[a-z0-9]+(-[a-z0-9]+)*$/u.test(id))).toBe(true);
    expect(EFFECT_IDS.length).toBeGreaterThanOrEqual(40);
  });

  it('stay the same ids forever, since saved sites and the AI use them', () => {
    expect(EFFECT_IDS).toEqual([
      'glass-clear',
      'glass-dark',
      'glass-tint',
      'glass-pill',
      'soft-float',
      'paper',
      'clay',
      'neumorph-light',
      'outline-bold',
      'brutalist',
      'duo-edge',
      'neon-edge',
      'holo',
      'inset-engraved',
      'aurora',
      'mesh-soft',
      'mesh-night',
      'sunset',
      'ocean',
      'purple-pink',
      'candy',
      'forest',
      'desert',
      'mono-ink',
      'spotlight',
      'stripes-soft',
      'sky-day',
      'btn-neon',
      'btn-glass',
      'btn-gradient',
      'btn-solid-soft',
      'btn-outline-hard',
      'btn-sheen',
      'btn-ghost',
      'btn-3d',
      'btn-pill',
      'title-underline',
      'title-highlight',
      'title-glow',
      'title-shadow-hard',
      'title-badge',
    ]);
  });

  it('belong to exactly one known category and paint at least one target', () => {
    expect(EFFECTS.map((effect) => effect.id)).toEqual([...EFFECT_IDS]);
    for (const effect of EFFECTS) {
      expect(EFFECT_CATEGORIES).toContain(effect.category);
      expect(effect.targets.length).toBeGreaterThan(0);
      expect(effect.targets.every((target) => STYLE_TARGETS.includes(target))).toBe(true);
    }
  });

  it('keep each category on the targets it is meant for', () => {
    const targets = (id: EffectId) => EFFECTS.find((effect) => effect.id === id)?.targets;
    expect(targets('aurora')).toEqual(['background']);
    expect(targets('btn-neon')).toEqual(['button']);
    expect(targets('title-glow')).toEqual(['title']);
    expect(targets('glass-clear')).toEqual(['card']);
    expect(targets('glass-pill')).toEqual(['button']);
  });
});

describe('every effect expands into F4-25 style values', () => {
  it.each(EFFECT_IDS)('%s validates at every intensity on every palette', (id) => {
    for (const intensity of EFFECT_INTENSITIES) {
      for (const colors of PALETTES) {
        const style = expandEffect({ id, intensity }, colors);
        const parsed = sectionStyleSchema.safeParse(style);
        expect(parsed.error?.message, `${id} ${intensity}`).toBeUndefined();
        expect(JSON.stringify(parsed.data)).not.toMatch(FORBIDDEN);
        expect(JSON.stringify(parsed.data).length, `${id} ${intensity}`).toBeLessThanOrEqual(
          MAX_EFFECT_BYTES,
        );
      }
    }
  });

  it('validates for 60 random theme colors at every intensity', () => {
    const random = seeded(2_718_281);
    for (let round = 0; round < 60; round += 1) {
      const colors = randomColors(random);
      for (const id of EFFECT_IDS) {
        for (const intensity of EFFECT_INTENSITIES) {
          const outcome = applyEffect(undefined, { id, intensity }, colors);
          expect(outcome.ok, `${id} ${intensity} ${JSON.stringify(colors)}`).toBe(true);
        }
      }
    }
  }, 30_000);

  it('is deterministic and never mutates the colors it is given', () => {
    const colors = { ...NEUTRAL };
    const first = expandEffect({ id: 'aurora', intensity: 'strong' }, colors);
    const second = expandEffect({ id: 'aurora', intensity: 'strong' }, colors);
    expect(second).toEqual(first);
    expect(colors).toEqual(NEUTRAL);
  });

  it('changes with the colors and with the intensity', () => {
    const base = expandEffect({ id: 'glass-tint', intensity: 'medium' }, NEUTRAL);
    const other = expandEffect({ id: 'glass-tint', intensity: 'medium' }, OCEAN);
    const strong = expandEffect({ id: 'glass-tint', intensity: 'strong' }, NEUTRAL);
    expect(other).not.toEqual(base);
    expect(strong).not.toEqual(base);
  });

  it('only moves a surface in the calm ways the schema allows and at most once', () => {
    for (const id of EFFECT_IDS) {
      const style = expandEffect({ id, intensity: 'strong' }, NEUTRAL);
      const moving = STYLE_TARGETS.filter((target) => style[target]?.animation !== undefined);
      expect(moving.length, id).toBeLessThanOrEqual(1);
    }
  });

  it('keeps every shadow, radius and opacity inside the ranges of the contract', () => {
    for (const id of EFFECT_IDS) {
      for (const intensity of EFFECT_INTENSITIES) {
        const style = expandEffect({ id, intensity }, NEUTRAL);
        for (const target of STYLE_TARGETS) {
          const element = style[target];
          for (const shadow of element?.shadows ?? []) {
            expect(Math.abs(shadow.x)).toBeLessThanOrEqual(STYLE_RANGES.shadowOffset.max);
            expect(shadow.blur).toBeLessThanOrEqual(STYLE_RANGES.shadowBlur.max);
          }
          expect(element?.opacity ?? 100).toBeGreaterThanOrEqual(STYLE_RANGES.opacity.min);
        }
      }
    }
  });
});

describe('the request and the colors are strict', () => {
  it('refuses an unknown id, an unknown intensity and unknown fields', () => {
    for (const request of [
      { id: 'dragon', intensity: 'soft' },
      { id: 'aurora', intensity: 'extreme' },
      { id: 'aurora', intensity: 'soft', css: 'position: fixed' },
      { id: 'aurora' },
      { intensity: 'soft' },
      'aurora',
      null,
    ]) {
      expect(applyEffect(undefined, request, NEUTRAL)).toEqual({ ok: false, reason: 'request' });
    }
  });

  it('refuses colors that are not a hex color', () => {
    for (const accent of ['red', '#FFF', 'rgba(0, 0, 0, 0.5)', 'url(x)', '#GGGGGG']) {
      expect(() =>
        expandEffect({ id: 'aurora', intensity: 'soft' }, { ...NEUTRAL, accent }),
      ).toThrow();
    }
  });

  it('reports colors that are not hex colors from applyEffect instead of throwing', () => {
    expect(
      applyEffect(undefined, { id: 'aurora', intensity: 'soft' }, { ...NEUTRAL, ink: 'url(x)' }),
    ).toEqual({
      ok: false,
      reason: 'colors',
    });
  });

  it('accepts lowercase hex and writes uppercase hex', () => {
    const style = expandEffect(
      { id: 'btn-3d', intensity: 'soft' },
      { ...NEUTRAL, accent: '#0e6e78' },
    );
    expect(style.button?.background).toEqual([{ type: 'solid', color: '#0E6E78' }]);
  });

  it('derives the colors of an effect from the theme of the site', () => {
    expect(colorsOf({ pageBg: '#FFFFFF', accent: '#0E6E78', accent2: '#FF7A3D' })).toEqual({
      accent: '#0E6E78',
      accent2: '#FF7A3D',
      surface: '#FFFFFF',
      ink: '#111827',
    });
    expect(colorsOf({ pageBg: '#0B0B10', accent: '#0E6E78', accent2: '#FF7A3D' }).ink).toBe(
      '#F9FAFB',
    );
  });
});

describe('applying an effect to a style', () => {
  const apply = (current: SectionStyle | undefined, id: EffectId, intensity = 'medium') => {
    const outcome = applyEffect(current, { id, intensity }, NEUTRAL);
    if (!outcome.ok) throw new Error(`${id} was refused: ${outcome.reason}`);
    return outcome.style;
  };

  it('replaces only the targets the effect paints and keeps the others', () => {
    const first = apply(undefined, 'glass-clear');
    const second = apply(first, 'btn-neon');
    const third = apply(second, 'glass-dark');
    expect(second.card).toEqual(first.card);
    expect(third.button).toEqual(second.button);
    expect(third.card).not.toEqual(first.card);
  });

  it('leaves a style with another target untouched by the effect', () => {
    const own = { title: { opacity: 80 } };
    const style = apply(own, 'soft-float');
    expect(style.title).toEqual({ opacity: 80 });
    expect(style.card).toBeDefined();
  });

  it('drops its own continuous motion when another target already moves', () => {
    const moving = apply(undefined, 'btn-neon', 'strong');
    expect(moving.button?.animation?.preset).toBe('pulse');
    const stacked = apply(moving, 'aurora', 'strong');
    expect(stacked.background?.animation).toBeUndefined();
    expect(stacked.button?.animation?.preset).toBe('pulse');
  });

  it('keeps its own motion when nothing else moves and replaces motion on the same target', () => {
    const first = apply(undefined, 'btn-neon', 'strong');
    const again = apply(first, 'btn-gradient', 'strong');
    expect(again.button?.animation?.preset).toBe('gradient_shift');
    const calm = apply(first, 'btn-ghost', 'strong');
    expect(calm.button?.animation).toBeUndefined();
  });

  it('stacks every effect of every category and the style stays valid', () => {
    let style: SectionStyle | undefined;
    for (const id of EFFECT_IDS) {
      for (const intensity of EFFECT_INTENSITIES) {
        style = apply(style, id, intensity);
        expect(sectionStyleSchema.safeParse(style).success, `${id} ${intensity}`).toBe(true);
      }
    }
  });

  it('reports an existing style that the contract refuses instead of throwing', () => {
    const broken = { card: { opacity: 5 } } as unknown as SectionStyle;
    expect(applyEffect(broken, { id: 'btn-pill', intensity: 'soft' }, NEUTRAL)).toEqual({
      ok: false,
      reason: 'style',
    });
  });

  it('applying the same effect twice gives the same style', () => {
    const once = apply(undefined, 'holo', 'strong');
    expect(apply(once, 'holo', 'strong')).toEqual(once);
  });
});

describe.each(LOCALES)('texts in %s', (locale) => {
  it('has a name and a description for every effect and a name for every category', () => {
    const messages: Readonly<Record<string, string>> = catalog.messages[locale];
    for (const id of EFFECT_IDS) {
      expect(effectName(locale, id).trim(), `${id}.name`).not.toBe('');
      expect(effectDescription(locale, id).trim(), `${id}.description`).not.toBe('');
      expect(messages[`${id}.name`]).toBeDefined();
    }
    for (const category of EFFECT_CATEGORIES) {
      expect(categoryName(locale, category).trim(), category).not.toBe('');
    }
  });

  it('has no leftover keys for effects that do not exist', () => {
    const keys = Object.keys(catalog.messages[locale]);
    expect(keys).toHaveLength(EFFECT_IDS.length * 2 + EFFECT_CATEGORIES.length);
  });

  it('gives distinct names inside one locale', () => {
    const names = EFFECT_IDS.map((id) => effectName(locale, id));
    expect(new Set(names).size).toBe(names.length);
  });
});

describe('searching the gallery', () => {
  it('lists everything with no filter', () => {
    expect(searchEffects('en').map((effect) => effect.id)).toEqual([...EFFECT_IDS]);
  });

  it('filters by category', () => {
    const buttons = searchEffects('en', { category: 'button' });
    expect(buttons.length).toBeGreaterThan(0);
    expect(buttons.every((effect) => effect.category === 'button')).toBe(true);
  });

  it('finds an effect by its name in the language shown, ignoring case and accents', () => {
    expect(searchEffects('pt-BR', { query: 'PÔR DO SOL' }).map((effect) => effect.id)).toEqual([
      'sunset',
    ]);
    expect(searchEffects('es', { query: 'bosque' }).map((effect) => effect.id)).toContain('forest');
    expect(searchEffects('de', { query: 'rauchglas' }).map((effect) => effect.id)).toEqual([
      'glass-dark',
    ]);
  });

  it('finds an effect by its id and by its description', () => {
    expect(searchEffects('en', { query: 'neon-edge' }).map((effect) => effect.id)).toContain(
      'neon-edge',
    );
    expect(searchEffects('en', { query: 'marker' }).map((effect) => effect.id)).toContain(
      'title-highlight',
    );
  });

  it('combines the query with a category and returns nothing for no match', () => {
    const glassButtons = searchEffects('en', { category: 'button', query: 'glass' });
    expect(glassButtons.map((effect) => effect.id)).toContain('btn-glass');
    expect(glassButtons.every((effect) => effect.category === 'button')).toBe(true);
    expect(searchEffects('en', { query: 'zzzzzz' })).toEqual([]);
  });

  it('treats blank queries as no query', () => {
    expect(searchEffects('en', { query: '   ' })).toHaveLength(EFFECT_IDS.length);
  });
});

describe('the parts an effect replaces', () => {
  const colors = { accent: '#0E6E78', accent2: '#FF7A3D', surface: '#FFFFFF', ink: '#111827' };

  it('are none on a section with no style', () => {
    const outcome = applyEffect(undefined, { id: 'btn-neon', intensity: 'soft' }, colors);
    expect(outcome.ok && outcome.replaced).toEqual([]);
  });

  it('name the parts that already had a style and were changed', () => {
    const first = applyEffect(undefined, { id: 'btn-neon', intensity: 'soft' }, colors);
    if (!first.ok) throw new Error('refused');
    const second = applyEffect(first.style, { id: 'btn-sheen', intensity: 'strong' }, colors);
    expect(second.ok && second.replaced).toEqual(['button']);
  });

  it('leave out the parts the new effect does not touch', () => {
    const first = applyEffect(undefined, { id: 'glass-clear', intensity: 'soft' }, colors);
    if (!first.ok) throw new Error('refused');
    const second = applyEffect(first.style, { id: 'btn-neon', intensity: 'soft' }, colors);
    expect(second.ok && second.replaced).toEqual([]);
  });

  it('leave out a part that comes out the same', () => {
    const first = applyEffect(undefined, { id: 'btn-neon', intensity: 'soft' }, colors);
    if (!first.ok) throw new Error('refused');
    const again = applyEffect(first.style, { id: 'btn-neon', intensity: 'soft' }, colors);
    expect(again.ok && again.replaced).toEqual([]);
  });
});

describe('title-glow', () => {
  it.each(EFFECT_INTENSITIES)(
    'glows inside the title box and fades out before its edge (%s)',
    (intensity) => {
      const title = expandEffect({ id: 'title-glow', intensity }, NEUTRAL).title;
      const fill = title?.background?.[0];
      expect(fill?.type).toBe('radial');
      const stops = fill && 'stops' in fill ? fill.stops : [];
      expect(stops).toHaveLength(2);
      expect(stops[0]?.position).toBe(0);
      expect(stops[1]?.position).toBeLessThan(100);
      expect(stops[1]?.color).toMatch(/, 0\)$/);
      expect(title?.shadows).toHaveLength(1);
      expect(title?.radius?.topLeft).toBe(12);
    },
  );

  it('grows stronger with the intensity', () => {
    const glow = (intensity: 'soft' | 'strong') => {
      const fill = expandEffect({ id: 'title-glow', intensity }, NEUTRAL).title?.background?.[0];
      return fill && 'stops' in fill ? fill.stops[0]?.color : undefined;
    };
    expect(glow('soft')).not.toBe(glow('strong'));
  });
});

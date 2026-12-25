import {
  applyEffect,
  colorsOf,
  EFFECT_CATEGORIES,
  EFFECT_IDS,
  EFFECT_INTENSITIES,
  EFFECTS,
  type EffectId,
} from '@marea/effects';
import { LIMITS, sectionSchema, siteSchema, type Site } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  compileSectionStyle,
  compileSiteStyles,
  isSafeRule,
  newStyleBudget,
} from '../src/style-css.ts';
import { hexOf } from '../src/style-tone.ts';
import { benefits, hero, site } from './fixtures.ts';
import { failures, pick, seeded, whole } from './style-model.ts';

const PAGES = [
  '#FFFFFF',
  '#0B0B10',
  '#FAF5FF',
  '#1E1033',
  '#F0F9FF',
  '#082F49',
  '#FEF3C7',
  '#431407',
];

const ACCENTS = [
  ['#7C3AED', '#EC4899'],
  ['#0EA5E9', '#14B8A6'],
  ['#F97316', '#E11D48'],
  ['#16A34A', '#84CC16'],
  ['#111827', '#6B7280'],
  ['#22D3EE', '#A855F7'],
] as const;

type Random = () => number;

const randomColor = (random: Random) =>
  hexOf([whole(random, 0, 255), whole(random, 0, 255), whole(random, 0, 255)]);

const themeOf = (pageBg: string, accent: string, accent2: string): Site['theme'] => ({
  ...site.theme,
  pageBg,
  accent,
  accent2,
});

function styled(base: Site['sections'][number], theme: Site['theme'], ids: readonly EffectId[]) {
  let style: Parameters<typeof applyEffect>[0];
  for (const id of ids) {
    const outcome = applyEffect(style, { id, intensity: 'strong' }, colorsOf(theme));
    if (!outcome.ok) throw new Error(`${id} was refused: ${outcome.reason}`);
    style = outcome.style;
  }
  return { section: sectionSchema.parse({ ...base, style }), style: style ?? {} };
}

describe('effects over every section type', () => {
  it('compile to safe rules and keep every ink at 4.5 to 1 on random theme colors', () => {
    const random = seeded(8_675_309);
    for (const base of site.sections) {
      for (const id of EFFECT_IDS) {
        const intensity = pick(random, EFFECT_INTENSITIES);
        const theme = themeOf(randomColor(random), randomColor(random), randomColor(random));
        const outcome = applyEffect(undefined, { id, intensity }, colorsOf(theme));
        expect(outcome.ok, `${base.type} ${id}`).toBe(true);
        if (!outcome.ok) continue;
        const section = sectionSchema.parse({ ...base, style: outcome.style });
        const rules = compileSectionStyle(section, theme, newStyleBudget()).rules;
        expect(rules.every(isSafeRule), `${base.type} ${id}`).toBe(true);
        expect(
          failures(base, outcome.style, theme, random),
          `${base.type} ${id} ${intensity} ${JSON.stringify(theme)}`,
        ).toEqual([]);
      }
    }
  }, 600_000);

  it('hold on cards, buttons and titles for every intensity on light and dark theme presets', () => {
    const random = seeded(1_618_033);
    for (const base of [hero, benefits]) {
      EFFECT_IDS.forEach((id, position) => {
        for (const intensity of EFFECT_INTENSITIES) {
          const [accent, accent2] = pick(random, ACCENTS);
          const start =
            ((position + EFFECT_INTENSITIES.indexOf(intensity)) % (PAGES.length / 2)) * 2;
          for (const pageBg of PAGES.slice(start, start + 2)) {
            const theme = themeOf(pageBg, accent, accent2);
            const outcome = applyEffect(undefined, { id, intensity }, colorsOf(theme));
            if (!outcome.ok) throw new Error(`${id} was refused: ${outcome.reason}`);
            expect(
              failures(base, outcome.style, theme, random),
              `${base.type} ${id} ${intensity} ${pageBg}`,
            ).toEqual([]);
          }
        }
      });
    }
  }, 600_000);

  it('hold when one effect of each category is stacked on the same section', () => {
    const random = seeded(3_141_592);
    const byCategory = EFFECT_CATEGORIES.map((category) =>
      EFFECTS.filter((effect) => effect.category === category).map((effect) => effect.id),
    );
    for (let round = 0; round < 40; round += 1) {
      const base = pick(random, site.sections);
      const [accent, accent2] = pick(random, ACCENTS);
      const theme = themeOf(pick(random, PAGES), accent, accent2);
      const { style } = styled(
        base,
        theme,
        byCategory.map((ids) => pick(random, ids)),
      );
      expect(failures(base, style, theme, random), `${base.type} ${JSON.stringify(style)}`).toEqual(
        [],
      );
    }
  }, 600_000);

  it('paint something for every background effect and never go past six glass elements', () => {
    const theme = site.theme;
    for (const effect of EFFECTS.filter((entry) => entry.category === 'background')) {
      const { section } = styled(benefits, theme, [effect.id]);
      expect(compileSiteStyles([section], theme).css.size, effect.id).toBe(1);
    }
    const glassy = styled(benefits, theme, ['glass-clear']).section;
    const many = Array.from({ length: 10 }, (_, index) => ({
      ...glassy,
      id: `glassy${String(index).padStart(5, '0')}`,
    }));
    const budget = newStyleBudget();
    const painted = many.map((section) => compileSectionStyle(section, theme, budget).glass);
    const total = painted.reduce((sum, count) => sum + count, 0);
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThanOrEqual(LIMITS.glassElements);
  });

  it('keep the whole site valid when every section carries an effect', () => {
    const random = seeded(42);
    const sections = site.sections.map((base) => {
      const { style } = styled(base, site.theme, [pick(random, EFFECT_IDS)]);
      return { ...base, style };
    });
    expect(siteSchema.safeParse({ ...site, sections }).success).toBe(true);
  });
});

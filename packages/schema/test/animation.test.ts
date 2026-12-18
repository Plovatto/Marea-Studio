import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import { migrate } from '../migrations/index.ts';
import {
  ANIMATION_COMBOS,
  ANIMATION_PARTS,
  ENTRANCES,
  fitAnimation,
  LIMITS,
  LOOPS,
  presetAnimation,
  sectionSchema,
  siteSchema,
  type Animation,
} from '../src/index.ts';

const RISE: Animation = {
  entrance: 'surgir',
  duration: 800,
  delay: 0,
  easing: 'suave',
  loop: 'nenhuma',
};
const ITEMS: Animation = { ...RISE, hover: 'elevar', stagger: 110 };

const heroIndex = example.sections.findIndex((section) => section.type === 'hero');
const ctaIndex = example.sections.findIndex((section) => section.type === 'cta');
const benefitsIndex = example.sections.findIndex((section) => section.type === 'benefits');

function withAnimation(index: number, animation: unknown) {
  const site = structuredClone(example) as { sections: { animation: unknown }[] };
  const section = site.sections[index];
  if (section) section.animation = animation;
  return siteSchema.safeParse(site).success;
}

const hero = (animation: unknown) => withAnimation(heroIndex, animation);

describe('section animations', () => {
  it('keeps the sites saved before animations', () => {
    expect(
      migrate(example).sections.every((section) => Object.keys(section.animation).length === 0),
    ).toBe(true);
  });

  it.each([
    [{}],
    [{ titulo: RISE }],
    [{ titulo: RISE, texto: { ...RISE, delay: LIMITS.animationDelay } }],
    [{ botoes: { ...RISE, hover: 'magnetico' }, midia: { ...RISE, hover: 'inclinar' } }],
    [{ titulo: { ...RISE, duration: 0, entrance: 'nenhuma', loop: 'girar' } }],
    [{ titulo: { ...RISE, duration: LIMITS.animationDuration } }],
  ])('accepts %j', (animation) => {
    expect(hero(animation)).toBe(true);
  });

  it.each([
    [{ titulo: { ...RISE, duration: LIMITS.animationDuration + 1 } }],
    [{ titulo: { ...RISE, duration: -1 } }],
    [{ titulo: { ...RISE, duration: 800.5 } }],
    [{ titulo: { ...RISE, delay: LIMITS.animationDelay + 1 } }],
    [{ titulo: { ...RISE, entrance: 'explode' } }],
    [{ titulo: { ...RISE, loop: 'dance' } }],
    [{ titulo: { ...RISE, easing: 'cubic-bezier(0,0,1,1)' } }],
    [{ titulo: { ...RISE, hover: 'elevar' } }],
    [{ titulo: { ...RISE, css: 'animation: x' } }],
    [{ titulo: { entrance: 'surgir' } }],
    [{ botoes: { ...RISE, hover: 'contorno' } }],
    [{ botoes: { ...RISE, hover: 'magnetico', stagger: 10 } }],
    [{ midia: { ...RISE, hover: 'elevar' } }],
    [{ itens: ITEMS }],
    [{ titulo: null }],
    [null],
  ])('rejects %j', (animation) => {
    expect(hero(animation)).toBe(false);
  });

  it('takes items only where the section has items, with a bounded sequence', () => {
    expect(withAnimation(benefitsIndex, { itens: ITEMS })).toBe(true);
    expect(withAnimation(benefitsIndex, { itens: { ...ITEMS, hover: 'magnetico' } })).toBe(false);
    expect(
      withAnimation(benefitsIndex, { itens: { ...ITEMS, stagger: LIMITS.animationStagger + 1 } }),
    ).toBe(false);
    expect(withAnimation(benefitsIndex, { botoes: { ...RISE, hover: 'nenhum' } })).toBe(false);
    expect(withAnimation(ctaIndex, { midia: { ...RISE, hover: 'nenhum' } })).toBe(false);
  });

  it('keeps the closed lists that the published pages depend on', () => {
    expect(ENTRANCES).toHaveLength(14);
    expect(LOOPS).toHaveLength(7);
    expect(ANIMATION_COMBOS).toEqual([
      'elegante',
      'divertido',
      'discreto',
      'impactante',
      'nenhuma',
    ]);
  });
});

describe('ready combinations', () => {
  const types = Object.keys(ANIMATION_PARTS) as (keyof typeof ANIMATION_PARTS)[];

  it.each(types)('fit every combination and the default to a %s section', (type) => {
    const section = example.sections.find((entry) => entry.type === type);
    for (const combo of [...ANIMATION_COMBOS, 'padrao'] as const) {
      const animation = presetAnimation(type, combo);
      expect(Object.keys(animation)).toEqual([...ANIMATION_PARTS[type]]);
      expect(sectionSchema.safeParse({ ...section, animation }).success).toBe(true);
    }
  });

  it('drops the hover a part does not take and keeps the sequence only for items', () => {
    expect(fitAnimation('titulo', ITEMS)).toEqual(RISE);
    expect(fitAnimation('botoes', ITEMS)).toEqual({ ...RISE, hover: 'elevar' });
    expect(fitAnimation('midia', ITEMS)).toEqual({ ...RISE, hover: 'nenhum' });
    expect(fitAnimation('itens', RISE)).toEqual({ ...RISE, hover: 'nenhum', stagger: 90 });
  });

  it('stops everything with the still combination', () => {
    const still = presetAnimation('benefits', 'nenhuma');
    expect(
      Object.values(still).every((part) => part?.entrance === 'nenhuma' && part.loop === 'nenhuma'),
    ).toBe(true);
    expect(still.itens?.stagger).toBe(0);
  });
});

import { presetAnimation, siteSchema, type SectionAnimation, type Site } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { createSection } from '../../../lib/sections.ts';
import { defaultSite } from '../../../sites/default-site.ts';
import {
  animateEverywhere,
  animationAt,
  animationPartOf,
  applyCombo,
  rhythmOf,
  setPartAnimation,
  speedOf,
} from './animation.ts';

const site = defaultSite('Loja', 'pt-BR');
const find = (value: Site, id: string) => {
  const section = value.sections.find((entry) => entry.id === id);
  if (!section) throw new Error(`no section ${id}`);
  return section;
};
const motion = (value: Site, id: string): SectionAnimation => find(value, id).animation;
const HERO = 'hero000001';
const BENEFITS = 'benefits01';
const CTA = 'cta0000001';

describe('animation defaults', () => {
  it('opens a new site with the elegant hero and the default entrances elsewhere', () => {
    expect(find(site, HERO).animation).toEqual(presetAnimation('hero', 'elegante'));
    expect(find(site, BENEFITS).animation).toEqual(presetAnimation('benefits', 'padrao'));
    expect(siteSchema.safeParse(site).success).toBe(true);
  });

  it('animates every new section like the mockup', () => {
    expect(createSection('faq', 'faq0000002', 'en').animation).toEqual(
      presetAnimation('faq', 'padrao'),
    );
  });
});

describe('part animation', () => {
  it('changes one part and keeps the others', () => {
    const before = find(site, HERO);
    const next = setPartAnimation(site, HERO, 'titulo', {
      ...animationAt(before, 'titulo'),
      entrance: 'esq',
      duration: 450,
    });
    const after = find(next, HERO).animation;
    expect(after.titulo).toMatchObject({ entrance: 'esq', duration: 450 });
    expect(after.texto).toEqual(before.animation.texto);
  });

  it('drops a hover the part does not take instead of saving it', () => {
    const next = setPartAnimation(site, HERO, 'titulo', {
      ...animationAt(find(site, HERO), 'titulo'),
      hover: 'elevar',
    });
    expect(find(next, HERO).animation.titulo).not.toHaveProperty('hover');
  });

  it('ignores values outside the allowed range', () => {
    const next = setPartAnimation(site, HERO, 'titulo', {
      ...animationAt(find(site, HERO), 'titulo'),
      duration: 5000,
    });
    expect(next).toBe(site);
  });

  it('ignores a part the section does not have', () => {
    expect(setPartAnimation(site, CTA, 'itens', animationAt(find(site, BENEFITS), 'itens'))).toBe(
      site,
    );
  });

  it('shows a missing part as still', () => {
    const bare = { ...find(site, BENEFITS), animation: {} };
    expect(animationAt(bare, 'itens')).toMatchObject({
      entrance: 'nenhuma',
      loop: 'nenhuma',
      hover: 'nenhum',
    });
  });
});

describe('combinations', () => {
  it('sets the whole section at once', () => {
    const next = applyCombo(site, BENEFITS, 'impactante');
    expect(find(next, BENEFITS).animation).toEqual(presetAnimation('benefits', 'impactante'));
  });

  it('copies the shared parts to every section and keeps what the source lacks', () => {
    const fun = applyCombo(site, HERO, 'divertido');
    const next = animateEverywhere(fun, HERO);
    const hero = motion(next, HERO);
    const benefits = motion(next, BENEFITS);
    expect(benefits.titulo).toEqual(hero.titulo);
    expect(benefits.texto).toEqual(hero.texto);
    expect(benefits.itens).toEqual(motion(site, BENEFITS).itens);
    expect(motion(next, CTA).botoes).toEqual(hero.botoes);
    expect(siteSchema.safeParse(next).success).toBe(true);
  });

  it('does nothing for a section that is gone', () => {
    expect(animateEverywhere(site, 'missing000')).toBe(site);
  });
});

describe('rhythm and speed', () => {
  it.each([
    [0, 'calm'],
    [30, 'calm'],
    [31, 'normal'],
    [69, 'normal'],
    [70, 'lively'],
    [100, 'lively'],
  ])('reads energy %i as %s', (energy, rhythm) => {
    expect(rhythmOf(energy)).toBe(rhythm);
  });

  it.each([
    [0, undefined],
    [200, 'fast'],
    [600, 'fast'],
    [700, 'normal'],
    [1050, 'normal'],
    [1100, 'slow'],
    [2000, 'slow'],
  ])('shows %i ms as the %s speed', (duration, speed) => {
    expect(speedOf(duration)).toBe(speed);
  });
});

describe('picked part', () => {
  it.each([
    [{ sectionId: HERO, field: 'title', hide: 'titulo' }, 'titulo'],
    [{ sectionId: HERO, field: 'eyebrow', hide: 'selo' }, 'texto'],
    [{ sectionId: HERO, field: 'cta', hide: 'botoes' }, 'botoes'],
    [{ sectionId: BENEFITS, field: 'title', itemId: 'benefit000001' }, 'itens'],
    [{ sectionId: HERO, field: 'other' }, undefined],
  ])('maps %j to %s', (ref, part) => {
    expect(animationPartOf(ref)).toBe(part);
  });
});

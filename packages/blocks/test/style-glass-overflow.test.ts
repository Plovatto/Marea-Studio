import { LIMITS, sectionSchema } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { compileSiteStyles } from '../src/style-css.ts';
import { coversSection, glassOverflow, matchedElements } from '../src/style-match.ts';
import { hero, pricing, site } from './fixtures.ts';

const glass = { blur: 10, saturation: 150, tint: '#FFFFFF', opacity: 40, highlight: false };

const photo = {
  type: 'imagem',
  imageKey: 'sites/test-site/img/abcdefghij.webp',
  effect: 'parada',
  overlay: 25,
};

const titled = (count: number) =>
  site.sections
    .slice(0, count)
    .map((section) => sectionSchema.parse({ ...section, style: { title: { glass } } }));

const drawn = (sections: ReturnType<typeof titled>) => {
  const css = compileSiteStyles(sections, site.theme).css;
  return sections.filter((entry) => css.get(entry.id)?.includes('backdrop-filter: blur')).length;
};

describe('glassOverflow', () => {
  it('is false for a site without style and within the budget of the compiler', () => {
    expect(glassOverflow(site.sections)).toBe(false);
    expect(glassOverflow(titled(LIMITS.glassElements))).toBe(false);
  });

  it('turns true exactly when the compiler stops drawing glass', () => {
    const over = titled(LIMITS.glassElements + 1);

    expect(glassOverflow(over)).toBe(true);
    expect(drawn(over)).toBe(LIMITS.glassElements);
    expect(drawn(titled(LIMITS.glassElements))).toBe(LIMITS.glassElements);
  });

  it('weights a card by the cards drawn', () => {
    const cards = sectionSchema.parse({ ...pricing, style: { card: { glass } } });
    const rest = titled(site.sections.length).filter((entry) => entry.id !== pricing.id);
    const room = LIMITS.glassElements - matchedElements(pricing, 'card');

    expect(glassOverflow([cards, ...rest.slice(0, room)])).toBe(false);
    expect(glassOverflow([cards, ...rest.slice(0, room + 1)])).toBe(true);
  });

  it('ignores the glass of a section a photo covers', () => {
    const covered = sectionSchema.parse({
      ...hero,
      background: photo,
      style: { section: { glass } },
    });

    expect(coversSection(covered)).toBe(true);
    expect(coversSection(hero)).toBe(false);
    expect(glassOverflow(Array.from({ length: LIMITS.glassElements + 1 }, () => covered))).toBe(
      false,
    );
  });
});

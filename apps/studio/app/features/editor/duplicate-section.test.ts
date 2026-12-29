import { enableApp } from '@marea/apps-kit';
import { decorationArtSchema, LIMITS, siteSchema, type Decoration, type Site } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { createSection, newSectionId } from '../../lib/sections.ts';
import { defaultSite } from '../../sites/default-site.ts';
import { addSection, duplicateSection } from './shared/index.ts';

const drawing = (id: string, anchor: Decoration['anchor'] = 'corner-tl'): Decoration => ({
  id,
  anchor,
  size: 30,
  rotation: 0,
  opacity: 40,
  art: decorationArtSchema.parse({
    tag: 'svg',
    attrs: { viewBox: '0 0 10 10', fill: 'none' },
    children: [{ tag: 'circle', attrs: { cx: 5, cy: 5, r: 4, fill: 'accent' } }],
  }),
});

const decorated = (count: number): Site => {
  const site = defaultSite('Loja', 'pt-BR');
  const list = Array.from({ length: count }, (_, index) =>
    drawing(`deco${String(index).padStart(6, '0')}`),
  );
  return {
    ...site,
    sections: site.sections.map((section) =>
      section.id === 'hero000001' ? { ...section, decorations: list } : section,
    ),
  };
};

describe('duplicateSection', () => {
  it('puts a copy with a new id right after the original', () => {
    const site = defaultSite('Loja', 'pt-BR');
    const next = duplicateSection(site, 'faq0000001', 'copy0000001');
    const index = site.sections.findIndex((section) => section.id === 'faq0000001');
    expect(next.sections).toHaveLength(site.sections.length + 1);
    expect(next.sections[index + 1]?.id).toBe('copy0000001');
    expect(next.sections[index + 1]).toEqual({ ...site.sections[index], id: 'copy0000001' });
    expect(siteSchema.safeParse(next).success).toBe(true);
  });

  it('gives every decoration of the copy a new id so the page keeps unique ids', () => {
    const site = decorated(3);
    const next = duplicateSection(site, 'hero000001', 'copy0000001');
    const original = next.sections[0]?.decorations?.map((entry) => entry.id);
    const copy = next.sections[1]?.decorations?.map((entry) => entry.id);
    expect(original).toEqual(['deco000000', 'deco000001', 'deco000002']);
    expect(copy).toHaveLength(3);
    expect(new Set([...(original ?? []), ...(copy ?? [])]).size).toBe(6);
    expect(next.sections[1]?.decorations?.map((entry) => entry.art)).toEqual(
      next.sections[0]?.decorations?.map((entry) => entry.art),
    );
    expect(siteSchema.safeParse(next).success).toBe(true);
  });

  it('keeps the same site when the copy would pass the page limit of drawings', () => {
    const site = decorated(LIMITS.decorationsPerPage);
    expect(duplicateSection(site, 'hero000001', 'copy0000001')).toBe(site);
  });

  it('keeps the same site at the section limit', () => {
    let full = defaultSite('Loja', 'pt-BR');
    while (full.sections.length < LIMITS.sections) {
      full = addSection(full, createSection('faq', newSectionId(), 'en'), null);
    }
    expect(duplicateSection(full, 'hero000001', 'copy0000001')).toBe(full);
  });

  it('keeps the same site for an unknown section or an id already in use', () => {
    const site = defaultSite('Loja', 'pt-BR');
    expect(duplicateSection(site, 'missing000', 'copy0000001')).toBe(site);
    expect(duplicateSection(site, 'faq0000001', 'hero000001')).toBe(site);
  });

  it('keeps the same site for the section that hosts an app', () => {
    const site = defaultSite('Loja', 'pt-BR');
    const on = enableApp(site, 'plans', createSection('pricing', 'pricing0002', 'pt-BR'));
    expect(on.apps.plans?.config.sectionId).toBe('pricing0001');
    expect(duplicateSection(on, 'pricing0001', 'copy0000001')).toBe(on);
    expect(duplicateSection(on, 'faq0000001', 'copy0000001').sections).toHaveLength(
      on.sections.length + 1,
    );
  });
});

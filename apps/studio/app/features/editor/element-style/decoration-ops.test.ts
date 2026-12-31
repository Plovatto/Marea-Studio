import { decorationArtSchema, siteSchema, type Decoration, type Site } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { defaultSite } from '../../../sites/default-site.ts';
import { moveDecoration, removeDecoration, visibleAbove } from './decoration-ops.ts';

const art = decorationArtSchema.parse({
  tag: 'svg',
  attrs: { viewBox: '0 0 10 10', fill: 'none' },
  children: [{ tag: 'circle', attrs: { cx: 5, cy: 5, r: 4, fill: 'accent' } }],
});

const drawing = (id: string): Decoration => ({
  id,
  anchor: 'corner-tl',
  size: 30,
  rotation: 0,
  opacity: 40,
  art,
});

const withArt = (ids: string[]): Site => {
  const site = defaultSite('Loja', 'pt-BR');
  return siteSchema.parse({
    ...site,
    sections: site.sections.map((section) =>
      section.id === 'hero000001' ? { ...section, decorations: ids.map(drawing) } : section,
    ),
  });
};

const idsOf = (site: Site) => site.sections[0]?.decorations?.map((entry) => entry.id);

describe('removeDecoration', () => {
  it('removes one drawing and keeps the others in order', () => {
    const site = withArt(['deco000001', 'deco000002', 'deco000003']);
    const next = removeDecoration(site, 'hero000001', 'deco000002');
    expect(idsOf(next)).toEqual(['deco000001', 'deco000003']);
    expect(siteSchema.safeParse(next).success).toBe(true);
  });

  it('drops the list when the last drawing goes', () => {
    const next = removeDecoration(withArt(['deco000001']), 'hero000001', 'deco000001');
    expect(next.sections[0]).not.toHaveProperty('decorations');
  });

  it('keeps the same site for an unknown drawing or section', () => {
    const site = withArt(['deco000001']);
    expect(removeDecoration(site, 'hero000001', 'missing000')).toBe(site);
    expect(removeDecoration(site, 'missing000', 'deco000001')).toBe(site);
  });
});

describe('moveDecoration', () => {
  it('moves a drawing up and down in the stack', () => {
    const site = withArt(['deco000001', 'deco000002', 'deco000003']);
    expect(idsOf(moveDecoration(site, 'hero000001', 'deco000003', 1))).toEqual([
      'deco000001',
      'deco000003',
      'deco000002',
    ]);
    expect(idsOf(moveDecoration(site, 'hero000001', 'deco000001', 2))).toEqual([
      'deco000002',
      'deco000003',
      'deco000001',
    ]);
  });

  it('clamps past the ends and keeps the same site when nothing moves', () => {
    const site = withArt(['deco000001', 'deco000002']);
    expect(moveDecoration(site, 'hero000001', 'deco000001', -5)).toBe(site);
    expect(moveDecoration(site, 'hero000001', 'deco000002', 9)).toBe(site);
    expect(idsOf(moveDecoration(site, 'hero000001', 'deco000001', 9))).toEqual([
      'deco000002',
      'deco000001',
    ]);
  });

  it('keeps the same site for an unknown drawing or section', () => {
    const site = withArt(['deco000001', 'deco000002']);
    expect(moveDecoration(site, 'hero000001', 'missing000', 0)).toBe(site);
    expect(moveDecoration(site, 'missing000', 'deco000001', 1)).toBe(site);
  });
});

describe('visibleAbove', () => {
  it('gives the visible section drawn right above, skipping hidden ones', () => {
    const site = defaultSite('Loja', 'pt-BR');
    const [first, second, third] = site.sections;
    expect(visibleAbove(site, third?.id ?? '')?.id).toBe(second?.id);
    const hidden = {
      ...site,
      sections: site.sections.map((section) =>
        section.id === second?.id ? { ...section, hidden: true } : section,
      ),
    };
    expect(visibleAbove(hidden, third?.id ?? '')?.id).toBe(first?.id);
  });

  it('has none for the first section, a hidden one or an unknown one', () => {
    const site = defaultSite('Loja', 'pt-BR');
    expect(visibleAbove(site, site.sections[0]?.id ?? '')).toBeUndefined();
    expect(visibleAbove(site, 'missing000')).toBeUndefined();
  });
});

import { decorationSchema, sectionSchema, type Decoration } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { decorationReach } from '../src/decoration-reach.ts';
import { cta, hero, site } from './fixtures.ts';

const decoration = (id: string, overrides: Partial<Decoration> = {}): Decoration =>
  decorationSchema.parse({
    id,
    anchor: 'corner-tl',
    size: 30,
    rotation: 0,
    opacity: 100,
    art: {
      tag: 'svg',
      attrs: { viewBox: '0 0 10 10', fill: 'none' },
      children: [{ tag: 'rect', attrs: { width: 10, height: 10, fill: 'ink' } }],
    },
    ...overrides,
  });

const decorated = (list: Decoration[], extra: object = {}) =>
  sectionSchema.parse({ ...hero, decorations: list, ...extra });

describe('decorationReach', () => {
  it('has nothing to say about a section without art', () => {
    expect(decorationReach(hero, undefined, site.theme)).toEqual({});
  });

  it('keeps a faint drawing as it is', () => {
    const faint = decoration('deco000001', { opacity: 5 });
    expect(decorationReach(decorated([faint]), undefined, site.theme)).toEqual({
      deco000001: 'full',
    });
  });

  it('says a strong drawing over the text is drawn lighter or not at all', () => {
    const strong = decoration('deco000001');
    const reach = decorationReach(decorated([strong]), undefined, site.theme).deco000001;
    expect(reach === 'dimmed' || reach === 'hidden').toBe(true);
  });

  it('says every drawing is hidden when the section style would put text over art', () => {
    const veil = { background: [{ type: 'solid', color: '#000000' }] };
    const section = decorated([decoration('deco000001', { opacity: 5 })], {
      style: { background: veil },
    });
    expect(decorationReach(section, undefined, site.theme)).toEqual({ deco000001: 'hidden' });
  });

  it('reports only the drawings of the section, not the seam halves of the one above', () => {
    const seam = decoration('deco000009', { anchor: 'between', opacity: 5 });
    const own = decoration('deco000001', { opacity: 5 });
    const reach = decorationReach(decorated([own]), { ...cta, decorations: [seam] }, site.theme);
    expect(Object.keys(reach)).toEqual(['deco000001']);
  });
});

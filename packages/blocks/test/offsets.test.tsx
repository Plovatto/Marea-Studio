import { MOVABLE_ITEM_TYPES, MOVABLE_PARTS, sectionSchema } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { offsetScale, paintOffset, sideRoom } from '../src/index.ts';
import { styles } from './styles-source.ts';
import {
  beforeAfter,
  benefits,
  cardFan,
  cardStack,
  carousel,
  countdown,
  cta,
  gravityTags,
  hero,
  html,
  prizeWheel,
  pricing,
  scratchCard,
  site,
  tiltCards,
  rule,
} from './fixtures.ts';

type Section = Parameters<typeof html>[0][number];

const moved = (section: Section, offsets: unknown, extra: object = {}) =>
  sectionSchema.parse({ ...section, ...extra, offsets });

const tagWith = (page: string, marker: string) => {
  const at = page.indexOf(marker);
  return page.slice(page.lastIndexOf('<', at), page.indexOf('>', at) + 1);
};

describe('moved parts', () => {
  it('draws nothing extra without offsets or with zero offsets', () => {
    expect(html([hero])).not.toContain('data-moved');
    expect(html([moved(hero, { titulo: { x: 0, y: 0 } })])).not.toContain('data-moved');
  });

  it('moves each hero part with two numbers and no other style', () => {
    const page = html([
      moved(
        hero,
        {
          selo: { x: 4, y: 8 },
          titulo: { x: 24, y: -8 },
          texto: { x: -2000, y: 2000 },
          botoes: { x: 12, y: 0 },
          midia: { x: 0, y: -40 },
        },
        { variant: 'split' },
      ),
    ]);
    expect(tagWith(page, 'class="mb-eyebrow"')).toContain(
      'data-moved="" style="--mb-dx:4;--mb-dy:8"',
    );
    expect(tagWith(page, 'class="mb-title"')).toContain(
      'data-moved="" style="--mb-dx:24;--mb-dy:-8"',
    );
    expect(tagWith(page, 'class="mb-lead"')).toContain('style="--mb-dx:-2000;--mb-dy:2000"');
    expect(tagWith(page, 'class="mb-actions"')).toContain('style="--mb-dx:12;--mb-dy:0"');
    expect(tagWith(page, 'class="mb-visual"')).toContain('style="--mb-dx:0;--mb-dy:-40"');
  });

  it('moves the heading of list and closing sections', () => {
    const page = html([
      moved(benefits, { titulo: { x: 8, y: 0 }, texto: { x: 0, y: 8 } }),
      moved(cta, { titulo: { x: -8, y: 0 } }),
    ]);
    expect(page.match(/data-moved/g)).toHaveLength(2);
    expect(tagWith(page, 'data-moved')).toContain('mb-title');
  });

  it('moves the heading of the interactive blocks and never their cards', () => {
    const blocks = [
      tiltCards,
      cardStack,
      cardFan,
      carousel,
      scratchCard,
      prizeWheel,
      gravityTags,
      beforeAfter,
      countdown,
    ];
    const page = html(
      blocks.map((section) =>
        moved(
          section,
          { titulo: { x: 8, y: 0 }, texto: { x: 0, y: 8 } },
          { content: { ...section.content, title: 'Title', subtitle: 'Text' } },
        ),
      ),
    );
    expect(page.match(/data-moved/g)).toHaveLength(blocks.length * 2);
    const still = html(blocks.map((section) => moved(section, { itens: { x: 8, y: 8 } })));
    expect(still).not.toContain('data-moved');
  });

  it('leaves the parts the editor cannot move where they are', () => {
    const page = html([
      moved(benefits, { itens: { x: 8, y: 8 } }),
      moved(cta, { botoes: { x: 8, y: 8 } }),
      moved(hero, { btn2: { x: 8, y: 8 } }),
    ]);
    expect(page).not.toContain('data-moved');
    expect(MOVABLE_PARTS.cta).not.toContain('botoes');
  });

  it('places the part with relative positioning only, scaled across on narrow pages', () => {
    const rule = styles.slice(styles.indexOf('.mb-section [data-moved]'));
    expect(rule.slice(0, rule.indexOf('}'))).toMatch(
      /position: relative;\s+top: calc\(var\(--mb-dy, 0\) \* 1px\);\s+left: calc\(var\(--mb-dx, 0\) \* min\(1px, 100cqw \/ 1200\)\);/,
    );
    expect(offsetScale(1200)).toBe(1);
    expect(offsetScale(1600)).toBe(1);
    expect(offsetScale(390)).toBeCloseTo(0.325, 6);
  });
});

describe('sideways room on every page width', () => {
  it('keeps a part as wide as the content within the 22 px phone margin', () => {
    expect(sideRoom(1104, true, 1200)).toEqual({ min: -44, max: 44 });
  });

  it('gives a narrower centred part the room left on the narrowest phone', () => {
    expect(sideRoom(300, true, 1200)).toEqual({ min: -76, max: 76 });
    expect(sideRoom(150, true, 1200)).toEqual({ min: -318, max: 318 });
  });

  it('measures a left-aligned part from the side margin', () => {
    expect(sideRoom(300, false, 1200)).toEqual({ min: -44, max: 76 });
  });

  it('assumes the widest part on pages wider than the one being edited', () => {
    expect(sideRoom(200, true, 390)).toEqual({ min: -44, max: 44 });
  });

  it('uses the side margins drawn by the page styles', () => {
    expect(styles).toContain('padding: var(--mb-pad) 48px;');
    const phone = styles.slice(styles.indexOf('@container (width < 600px)'));
    expect(phone.slice(0, phone.indexOf('}'))).toContain('padding-inline: 22px;');
  });
});

const sectionOf = (type: Section['type']) => {
  const found = site.sections.find((entry) => entry.type === type);
  if (!found) throw new Error(`no ${type} section in the example`);
  return found;
};

const firstItem = (section: Section) => {
  const item = section.items[0];
  if (!item) throw new Error('no item');
  return item.id;
};

describe('moved items', () => {
  it.each(MOVABLE_ITEM_TYPES)('moves a card of a %s section and no other', (type) => {
    const section = sectionOf(type);
    const page = html([moved(section, { [firstItem(section)]: { x: 12, y: -6 } })]);
    expect(page.match(/data-moved/g)).toHaveLength(1);
    expect(tagWith(page, 'data-moved')).toContain('data-moved="" style="--mb-dx:12;--mb-dy:-6"');
  });

  it('draws nothing extra for a zero position and nothing for an unknown id', () => {
    const section = sectionOf('benefits');
    const still = html([moved(section, { [firstItem(section)]: { x: 0, y: 0 } })]);
    expect(still).not.toContain('data-moved');
    const lost = html([{ ...section, offsets: { aaaaaaaaaa: { x: 4, y: 4 } } }]);
    expect(lost).not.toContain('data-moved');
  });

  it('moves a plan card', () => {
    const plan = pricing.items.find((entry) => entry.highlighted) ?? pricing.items[0];
    expect(plan).toBeDefined();
    const page = html([moved(pricing, { [String(plan?.id)]: { x: 3, y: 3 } })]);
    expect(page.match(/data-moved/g)).toHaveLength(1);
  });

  it.each(['constructor'])('does not read an inherited value for an item called %s', (name) => {
    const section = sectionOf('benefits');
    const renamed = sectionSchema.parse({
      ...section,
      items: section.items.map((item, index) => (index === 0 ? { ...item, id: name } : item)),
    });
    expect(html([renamed])).not.toContain('data-moved');
    const placed = sectionSchema.parse({ ...renamed, offsets: { [name]: { x: 6, y: 0 } } });
    expect(tagWith(html([placed]), 'data-moved')).toContain('style="--mb-dx:6;--mb-dy:0"');
  });

  it('never moves the cards of the interactive blocks', () => {
    const blocks = [cardStack, cardFan, carousel, prizeWheel, gravityTags];
    const page = html(
      blocks.map((section) => ({ ...section, offsets: { [firstItem(section)]: { x: 8, y: 8 } } })),
    );
    expect(page).not.toContain('data-moved');
  });
});

describe('layers in the page', () => {
  const layered = (layer: number | undefined, x = 0, y = 0) => {
    const section = sectionOf('benefits');
    return html([
      moved(section, { [firstItem(section)]: layer === undefined ? { x, y } : { x, y, layer } }),
    ]);
  };

  it('writes the layer as one variable next to the position', () => {
    const tag = tagWith(layered(3, 5, 6), 'data-moved');
    expect(tag).toContain('data-moved="" data-layer=""');
    expect(tag).toContain('style="--mb-dx:5;--mb-dy:6;--mb-layer:3"');
  });

  it('draws a layer alone without moving the thing', () => {
    expect(tagWith(layered(-4), 'data-moved')).toContain(
      'style="--mb-dx:0;--mb-dy:0;--mb-layer:-4"',
    );
  });

  it('writes nothing for layer 0 or no layer', () => {
    expect(layered(0)).not.toContain('data-layer');
    expect(layered(0)).not.toContain('data-moved');
    expect(layered(undefined, 4, 4)).not.toContain('--mb-layer');
    expect(layered(0, 4, 4)).not.toContain('data-layer');
  });

  it('moves the heading parts with layers too', () => {
    const section = sectionOf('benefits');
    const page = html([moved(section, { titulo: { x: 0, y: 0, layer: 2 } })]);
    expect(tagWith(page, 'data-layer')).toContain('mb-title');
  });
});

describe('layer styles', () => {
  const layerRule = rule('.mb-section [data-moved][data-layer]');

  it('bounds the z-index to the layer range and applies it only to layered things', () => {
    expect(layerRule).toContain('z-index: clamp(-10, var(--mb-layer, 0), 10);');
    expect(rule('.mb-section [data-moved]')).not.toContain('z-index');
  });

  it('keeps every section its own stacking context under the editor chrome and dialogs', () => {
    expect(rule('.mb-section')).toContain('isolation: isolate;');
    expect(styles).toMatch(/\n\.mb-inner \{\s+position: relative;\s+z-index: 3;/);
  });

  it('never positions moved things as fixed or sticky and never uses an unbounded z-index', () => {
    const moving = [rule('.mb-section [data-moved]'), layerRule].join('\n');
    expect(moving).not.toMatch(/position: (?:fixed|sticky|absolute)/);
    const declarations = moving.split('\n').filter((entry) => entry.includes('z-index'));
    expect(declarations.map((entry) => entry.trim())).toEqual([
      'z-index: clamp(-10, var(--mb-layer, 0), 10);',
    ]);
    expect(styles.match(/--mb-layer/g)).toHaveLength(1);
  });

  it('keeps the section clipping what leaves it, so nothing escapes the page sideways', () => {
    expect(rule('.mb-section')).toContain('overflow: hidden;');
  });
});

describe('painting a position while dragging', () => {
  const fake = () => {
    const attributes = new Map<string, string>();
    const variables = new Map<string, string>();
    return {
      attributes,
      variables,
      setAttribute: (name: string, value: string) => {
        attributes.set(name, value);
      },
      removeAttribute: (name: string) => {
        attributes.delete(name);
      },
      style: {
        setProperty: (name: string, value: string | null) => {
          variables.set(name, String(value));
        },
        removeProperty: (name: string) => {
          const old = variables.get(name) ?? '';
          variables.delete(name);
          return old;
        },
      },
    };
  };

  it('paints the position and the layer, then clears both', () => {
    const element = fake();
    paintOffset(element, { x: 4, y: -2, layer: 5 });
    expect([...element.attributes.keys()]).toEqual(['data-moved', 'data-layer']);
    expect(Object.fromEntries(element.variables)).toEqual({
      '--mb-dx': '4',
      '--mb-dy': '-2',
      '--mb-layer': '5',
    });
    paintOffset(element, { x: 0, y: 0 });
    expect(element.attributes.size).toBe(0);
    expect(element.variables.size).toBe(0);
  });

  it('drops the layer and keeps the position when the layer goes back to 0', () => {
    const element = fake();
    paintOffset(element, { x: 4, y: 4, layer: 2 });
    paintOffset(element, { x: 4, y: 4, layer: 0 });
    expect([...element.attributes.keys()]).toEqual(['data-moved']);
    expect(element.variables.has('--mb-layer')).toBe(false);
  });
});

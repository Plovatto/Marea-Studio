import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import {
  ANIMATION_PARTS,
  LIMITS,
  ITEM_MOTION,
  MOVABLE_PARTS,
  presetAnimation,
  sectionForm,
  sectionSchema,
} from '../src/index.ts';

const TYPES = ['tilt_cards', 'card_stack', 'card_fan', 'carousel'] as const;

type Type = (typeof TYPES)[number];

const MAX_ITEMS: Record<Type, number> = {
  tilt_cards: LIMITS.tiltCards,
  card_stack: LIMITS.stackCards,
  card_fan: LIMITS.fanCards,
  carousel: LIMITS.carouselCards,
};

function sectionOf(type: Type) {
  const found = example.sections.find((entry) => entry.type === type);
  if (!found) throw new Error(`the example site has no ${type} section`);
  return found;
}

const valid = (section: unknown) => sectionSchema.safeParse(section).success;

const listOf = (type: Type, count: number) => {
  const [first] = sectionOf(type).items;
  return Array.from({ length: count }, (_, index) => ({
    ...first,
    id: `i${String(index).padStart(10, '0')}`,
  }));
};

describe('interactive sections', () => {
  it.each(TYPES)('accepts the example %s section', (type) => {
    expect(valid(sectionOf(type))).toBe(true);
  });

  it.each(TYPES)('takes 1 to the item limit of a %s section', (type) => {
    const section = sectionOf(type);
    const max = MAX_ITEMS[type];
    expect(valid({ ...section, items: [] })).toBe(false);
    expect(valid({ ...section, items: listOf(type, 1) })).toBe(true);
    expect(valid({ ...section, items: listOf(type, max) })).toBe(true);
    expect(valid({ ...section, items: listOf(type, max + 1) })).toBe(false);
    expect(sectionForm(type)).toMatchObject({ minItems: 1, maxItems: max });
  });

  it.each(TYPES)('keeps one variant and the list parts on a %s section', (type) => {
    const section = sectionOf(type);
    expect(valid({ ...section, variant: 'cards' })).toBe(false);
    expect(valid({ ...section, hide: { botoes: true } })).toBe(false);
    expect(valid({ ...section, hide: { titulo: true, texto: true, itens: true } })).toBe(true);
    expect(sectionForm(type).parts).toEqual(['titulo', 'texto', 'itens']);
    expect(ANIMATION_PARTS[type]).toEqual(['titulo', 'texto', 'itens']);
    expect(valid({ ...section, animation: presetAnimation(type, 'divertido') })).toBe(true);
  });

  it.each(TYPES)('moves only the title and text of a %s section', (type) => {
    const section = sectionOf(type);
    const at = { x: -2000, y: 2000 };
    expect(MOVABLE_PARTS[type]).toEqual(['titulo', 'texto']);
    expect(valid({ ...section, offsets: { titulo: at, texto: at } })).toBe(true);
    expect(valid({ ...section, offsets: { titulo: { x: 2001, y: 0 } } })).toBe(false);
    expect(valid({ ...section, offsets: { botoes: at } })).toBe(false);
  });

  it.each(TYPES)('rejects repeated ids and unknown item fields on a %s section', (type) => {
    const section = sectionOf(type);
    const [first] = listOf(type, 1);
    expect(valid({ ...section, items: [first, first] })).toBe(false);
    expect(valid({ ...section, items: [{ ...first, image: 'x' }] })).toBe(false);
  });

  it('needs a title on every card of the titled sections', () => {
    for (const type of ['tilt_cards', 'card_fan', 'carousel'] as const) {
      const [first] = listOf(type, 1);
      expect(valid({ ...sectionOf(type), items: [{ ...first, title: '  ' }] })).toBe(false);
      expect(valid({ ...sectionOf(type), items: [{ ...first, text: '' }] })).toBe(true);
    }
  });

  it('needs the text of a stacked card and keeps its signature short', () => {
    const section = sectionOf('card_stack');
    const [first] = listOf('card_stack', 1);
    const withItem = (change: object) => ({ ...section, items: [{ ...first, ...change }] });
    expect(valid(withItem({ text: '' }))).toBe(false);
    expect(valid(withItem({ text: 'Linha um\nLinha dois' }))).toBe(true);
    expect(valid(withItem({ text: 'x'.repeat(LIMITS.text + 1) }))).toBe(false);
    expect(valid(withItem({ author: '' }))).toBe(true);
    expect(valid(withItem({ author: 'x'.repeat(LIMITS.signature) }))).toBe(true);
    expect(valid(withItem({ author: 'x'.repeat(LIMITS.signature + 1) }))).toBe(false);
    expect(valid(withItem({ author: 'Ana\nRecife' }))).toBe(false);
    expect(sectionSchema.parse(withItem({ author: '  Ana · Recife ' })).items[0]).toMatchObject({
      author: 'Ana · Recife',
    });
  });

  it('describes the stacked card fields for the editor', () => {
    expect(sectionForm('card_stack').item).toEqual([
      { path: ['text'], min: 1, max: LIMITS.text, multiline: true },
      { path: ['author'], min: 0, max: LIMITS.signature, multiline: false },
    ]);
  });

  it('stores no item hover where the cards move on their own, and no sequence for whole decks', () => {
    expect(ITEM_MOTION).toMatchObject({
      tilt_cards: 'sequence',
      card_stack: 'whole',
      card_fan: 'whole',
      carousel: 'full',
    });
    const itemsOf = (type: Type) => presetAnimation(type, 'divertido').itens;
    expect(itemsOf('carousel')).toMatchObject({ hover: 'inclinar', stagger: 100 });
    expect(itemsOf('tilt_cards')).toMatchObject({ stagger: 100 });
    expect(itemsOf('tilt_cards')).not.toHaveProperty('hover');
    for (const type of ['card_stack', 'card_fan'] as const) {
      expect(itemsOf(type)).not.toHaveProperty('hover');
      expect(itemsOf(type)).not.toHaveProperty('stagger');
      const animation = { itens: { ...itemsOf(type), stagger: 100 } };
      expect(valid({ ...sectionOf(type), animation })).toBe(false);
    }
    const hovering = { itens: { ...itemsOf('tilt_cards'), hover: 'elevar' } };
    expect(valid({ ...sectionOf('tilt_cards'), animation: hovering })).toBe(false);
  });
});

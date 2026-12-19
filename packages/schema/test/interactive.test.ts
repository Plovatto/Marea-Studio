import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import {
  ANIMATION_PARTS,
  LIMITS,
  ITEM_MOTION,
  MOVABLE_PARTS,
  ownsImageKeys,
  presetAnimation,
  sectionForm,
  sectionSchema,
  siteSchema,
} from '../src/index.ts';

const TYPES = ['tilt_cards', 'card_stack', 'card_fan', 'carousel'] as const;

const PLAY_TYPES = [
  'scratch_card',
  'prize_wheel',
  'gravity_tags',
  'before_after',
  'countdown',
] as const;

const ALL_TYPES = [...TYPES, ...PLAY_TYPES];

type Type = (typeof TYPES)[number];

type AnyType = (typeof ALL_TYPES)[number];

const MAX_ITEMS: Record<Type, number> = {
  tilt_cards: LIMITS.tiltCards,
  card_stack: LIMITS.stackCards,
  card_fan: LIMITS.fanCards,
  carousel: LIMITS.carouselCards,
};

function sectionOf(type: AnyType) {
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
  it.each(ALL_TYPES)('accepts the example %s section', (type) => {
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

  it.each(ALL_TYPES)('keeps one variant and the list parts on a %s section', (type) => {
    const section = sectionOf(type);
    expect(valid({ ...section, variant: 'cards' })).toBe(false);
    expect(valid({ ...section, hide: { botoes: true } })).toBe(false);
    expect(valid({ ...section, hide: { titulo: true, texto: true, itens: true } })).toBe(true);
    expect(sectionForm(type).parts).toEqual(['titulo', 'texto', 'itens']);
    expect(ANIMATION_PARTS[type]).toEqual(['titulo', 'texto', 'itens']);
    expect(valid({ ...section, animation: presetAnimation(type, 'divertido') })).toBe(true);
  });

  it.each(ALL_TYPES)('moves only the title and text of a %s section', (type) => {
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

const withContent = (type: AnyType, change: object) => {
  const section = sectionOf(type);
  return { ...section, content: { ...section.content, ...change } };
};

const listed = (type: 'prize_wheel' | 'gravity_tags', count: number, change: object = {}) => {
  const [first] = sectionOf(type).items;
  const items = Array.from({ length: count }, (_, index) => ({
    ...first,
    id: `p${String(index).padStart(10, '0')}`,
    ...change,
  }));
  return { ...sectionOf(type), items };
};

describe('play sections', () => {
  it('stores the item motion of every play block as a whole, without hover or sequence', () => {
    for (const type of PLAY_TYPES) {
      expect(ITEM_MOTION[type]).toBe('whole');
      const items = presetAnimation(type, 'divertido').itens;
      expect(items).not.toHaveProperty('hover');
      expect(items).not.toHaveProperty('stagger');
      expect(valid({ ...sectionOf(type), animation: { itens: { ...items, stagger: 90 } } })).toBe(
        false,
      );
    }
  });

  it('takes no items in the scratch card, before and after and countdown', () => {
    for (const type of ['scratch_card', 'before_after', 'countdown'] as const) {
      expect(valid({ ...sectionOf(type), items: [{ id: 'x000000001', text: 'x' }] })).toBe(false);
      expect(sectionForm(type)).toMatchObject({ minItems: 0, maxItems: 0 });
    }
  });

  it('needs the prize of the scratch card and keeps it on one short line', () => {
    expect(valid(withContent('scratch_card', { reveal: '' }))).toBe(false);
    expect(valid(withContent('scratch_card', { reveal: 'x'.repeat(LIMITS.scratchPrize) }))).toBe(
      true,
    );
    expect(
      valid(withContent('scratch_card', { reveal: 'x'.repeat(LIMITS.scratchPrize + 1) })),
    ).toBe(false);
    expect(valid(withContent('scratch_card', { reveal: 'A\nB' }))).toBe(false);
    expect(valid(withContent('scratch_card', { threshold: 50 }))).toBe(false);
    expect(sectionForm('scratch_card').content).toContainEqual({
      path: ['reveal'],
      min: 1,
      max: LIMITS.scratchPrize,
      multiline: false,
    });
  });

  it('takes 2 to 12 prizes on the wheel, each a short line', () => {
    expect(valid(listed('prize_wheel', 1))).toBe(false);
    expect(valid(listed('prize_wheel', LIMITS.wheelPrizesMin))).toBe(true);
    expect(valid(listed('prize_wheel', LIMITS.wheelPrizes))).toBe(true);
    expect(valid(listed('prize_wheel', LIMITS.wheelPrizes + 1))).toBe(false);
    expect(valid(listed('prize_wheel', 2, { prize: '' }))).toBe(false);
    expect(valid(listed('prize_wheel', 2, { prize: 'x'.repeat(LIMITS.wheelPrize) }))).toBe(true);
    expect(valid(listed('prize_wheel', 2, { prize: 'x'.repeat(LIMITS.wheelPrize + 1) }))).toBe(
      false,
    );
    expect(valid(listed('prize_wheel', 2, { weight: 3 }))).toBe(false);
    expect(sectionForm('prize_wheel')).toMatchObject({
      minItems: LIMITS.wheelPrizesMin,
      maxItems: LIMITS.wheelPrizes,
      item: [{ path: ['prize'], min: 1, max: LIMITS.wheelPrize, multiline: false }],
    });
  });

  it('takes 1 to 12 gravity tags, each a short line', () => {
    expect(valid(listed('gravity_tags', 0))).toBe(false);
    expect(valid(listed('gravity_tags', LIMITS.tags))).toBe(true);
    expect(valid(listed('gravity_tags', LIMITS.tags + 1))).toBe(false);
    expect(valid(listed('gravity_tags', 1, { text: 'x'.repeat(LIMITS.tag) }))).toBe(true);
    expect(valid(listed('gravity_tags', 1, { text: 'x'.repeat(LIMITS.tag + 1) }))).toBe(false);
    expect(valid(listed('gravity_tags', 1, { text: 'a\nb' }))).toBe(false);
    const [first] = listed('gravity_tags', 1).items;
    expect(valid({ ...sectionOf('gravity_tags'), items: [first, first] })).toBe(false);
  });

  it('needs both labels of before and after and a whole starting position from 0 to 100', () => {
    expect(valid(withContent('before_after', { before: '' }))).toBe(false);
    for (const side of ['before', 'after']) {
      const longest = 'x'.repeat(LIMITS.compareLabel);
      expect(valid(withContent('before_after', { [side]: longest }))).toBe(true);
      expect(valid(withContent('before_after', { [side]: `${longest}x` }))).toBe(false);
    }
    for (const position of [0, 100]) {
      expect(valid(withContent('before_after', { position }))).toBe(true);
    }
    for (const position of [-1, 101, 50.5, '50', null]) {
      expect(valid(withContent('before_after', { position }))).toBe(false);
    }
  });

  it('takes images of the site only with a description', () => {
    const key = 'sites/site-1/img/beforephoto1.webp';
    expect(valid(withContent('before_after', { beforeImage: { key, alt: 'Sala antiga' } }))).toBe(
      true,
    );
    const longest = 'x'.repeat(LIMITS.imageAlt);
    expect(valid(withContent('before_after', { afterImage: { key, alt: longest } }))).toBe(true);
    for (const image of [
      { key, alt: '' },
      { key },
      { key: 'https://example.com/a.webp', alt: 'x' },
      { key: 'sites/site-1/img/../x.webp', alt: 'x' },
      { key, alt: 'x', src: 'x' },
      { key, alt: 'x'.repeat(LIMITS.imageAlt + 1) },
    ]) {
      expect(valid(withContent('before_after', { afterImage: image }))).toBe(false);
    }
  });

  it('counts the before and after images as images of the site', () => {
    const image = (site: string) => ({ key: `sites/${site}/img/beforephoto1.webp`, alt: 'x' });
    const siteWith = (site: string) =>
      siteSchema.parse({
        ...example,
        sections: example.sections.map((section) =>
          section.type === 'before_after'
            ? withContent('before_after', { beforeImage: image(site) })
            : section,
        ),
      });
    expect(ownsImageKeys(siteWith('site-1'), 'site-1')).toBe(true);
    expect(ownsImageKeys(siteWith('site-2'), 'site-1')).toBe(false);
  });

  it('takes the countdown target only as a whole minute in UTC within the allowed years', () => {
    const target = (value: unknown) => valid(withContent('countdown', { target: value }));
    expect(target('2027-06-01T15:30:00.000Z')).toBe(true);
    expect(target(LIMITS.countdownFrom)).toBe(true);
    expect(target('2099-12-31T23:59:00.000Z')).toBe(true);
    for (const value of [
      LIMITS.countdownUntil,
      '2019-12-31T23:59:00.000Z',
      '2027-06-01T15:30:10.000Z',
      '2027-06-01T15:30:00Z',
      '2027-06-01T15:30:00.000+02:00',
      '2027-06-01T15:30',
      '2027-02-30T10:00:00.000Z',
      '2027-06-01T24:00:00.000Z',
      1_780_000_000_000,
    ]) {
      expect(target(value)).toBe(false);
    }
  });

  it('shows zeros or a short text after the end, and nothing else', () => {
    expect(valid(withContent('countdown', { ended: 'zeros' }))).toBe(true);
    expect(valid(withContent('countdown', { ended: 'hide' }))).toBe(false);
    expect(valid(withContent('countdown', { endText: '' }))).toBe(false);
    expect(valid(withContent('countdown', { endText: 'x'.repeat(LIMITS.countdownEnd + 1) }))).toBe(
      false,
    );
    expect(sectionForm('countdown').content.map((field) => field.path.join('.'))).toEqual([
      'title',
      'subtitle',
      'endText',
    ]);
  });
});

import { LIMITS, siteSchema, type Site } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { defaultSite } from '../../../sites/default-site.ts';
import {
  addItem,
  moveItem,
  parseAmount,
  removeItem,
  setContent,
  setCurrency,
  setHidden,
  setHighlighted,
  setItem,
  setItemOffset,
  setOffset,
  type Plan,
} from './items.ts';
import { newSectionId } from '../../../lib/sections.ts';
import { createEditorStore, siteBytes } from './store.ts';

const site = defaultSite('Loja', 'pt-BR');

function section(value: Site, type: string) {
  const found = value.sections.find((entry) => entry.type === type);
  if (!found) throw new Error(`no ${type} section`);
  return found;
}

const hero = section(site, 'hero').id;
const benefits = section(site, 'benefits').id;
const pricing = section(site, 'pricing').id;
const plans = (value: Site) => section(value, 'pricing').items as Plan[];
const title = (value: Site) => (section(value, 'hero').content as { title?: string }).title;

describe('text editing', () => {
  it('stores trimmed text and accepts an emptied optional field', () => {
    expect(title(setContent(site, hero, ['title'], '  Olá 🌊  '))).toBe('Olá 🌊');
    expect(title(setContent(site, hero, ['title'], ''))).toBe('');
  });

  it.each([
    ['too long', 'a'.repeat(LIMITS.title + 1)],
    ['a control character', 'a\tb'],
  ])('ignores a value that is %s', (_, value) => {
    expect(setContent(site, hero, ['title'], value)).toBe(site);
  });

  it('ignores an unknown field and an emptied required item field', () => {
    const [first] = section(site, 'benefits').items;

    expect(setContent(site, hero, ['html'], 'x')).toBe(site);
    expect(setItem(site, benefits, first?.id ?? '', ['title'], ' ')).toBe(site);
  });
});

describe('item operations', () => {
  it('adds up to the limit and removes down to one', () => {
    let value = site;
    for (let count = 0; count < LIMITS.benefits + 2; count += 1) {
      value = addItem(value, benefits, newSectionId());
    }
    expect(section(value, 'benefits').items).toHaveLength(LIMITS.benefits);
    expect(siteSchema.safeParse(value).success).toBe(true);

    for (const item of section(value, 'benefits').items) {
      value = removeItem(value, benefits, item.id);
    }
    expect(section(value, 'benefits').items).toHaveLength(1);
  });

  it('adds nothing to a section without items', () => {
    expect(addItem(site, hero, newSectionId())).toBe(site);
  });

  it('moves an item and clamps at the ends', () => {
    const [first, second] = section(site, 'benefits').items;
    const moved = moveItem(site, benefits, first?.id ?? '', 1);

    expect(section(moved, 'benefits').items[0]?.id).toBe(second?.id);
    expect(moveItem(site, benefits, first?.id ?? '', -1)).toBe(site);
  });
});

describe('plans', () => {
  const amount = (currency: string) => ({ type: 'amount', amount_minor: 1000, currency });
  const [first = '', second = ''] = plans(site).map((plan) => plan.id);

  it('keeps one currency across the plans', () => {
    const priced = setItem(site, pricing, first, ['price'], amount('BRL'));
    expect(setItem(priced, pricing, second, ['price'], amount('USD'))).toBe(priced);

    const both = setItem(priced, pricing, second, ['price'], amount('BRL'));
    const changed = setCurrency(both, pricing, 'EUR');

    expect(plans(changed).map((plan) => plan.price)).toEqual([amount('EUR'), amount('EUR')]);
  });

  it('highlights a single plan', () => {
    const changed = setHighlighted(site, pricing, first, true);

    expect(plans(changed).map((plan) => plan.highlighted)).toEqual([true, false]);
    expect(
      plans(setHighlighted(changed, pricing, first, false)).map((plan) => plan.highlighted),
    ).toEqual([false, false]);
  });

  it.each([
    ['0', 0],
    ['12', 1200],
    ['12,5', 1250],
    ['12.05', 1205],
    ['12,', 1200],
    ['1000000', 100_000_000],
  ])('reads %s as minor units', (text, minor) => {
    expect(parseAmount(text)).toBe(minor);
  });

  it.each(['', '-1', '1.000,00', '1000000,01', '1,005', 'abc'])('rejects %s', (text) => {
    expect(parseAmount(text)).toBeNull();
  });
});

const titleEditor = () => {
  const store = createEditorStore(site);
  const type = (value: string) => {
    store.getState().change((current) => setContent(current, hero, ['title'], value), 'title');
  };
  return { store, type };
};

describe('editor history and size', () => {
  it('groups the keystrokes of one field into one undo step', () => {
    const { store, type } = titleEditor();

    type('N');
    type('No');
    store.getState().endEdit();
    type('Novo');

    store.temporal.getState().undo();
    expect(title(store.getState().site)).toBe('No');
    store.temporal.getState().undo();
    expect(title(store.getState().site)).toBe(title(site));
  });

  it('cancels a field edit: the site and the undo history go back as if it never happened', () => {
    const { store, type } = titleEditor();

    type('N');
    type('No');
    store.getState().cancelEdit();

    expect(store.getState().site).toBe(site);
    expect(store.getState().editing).toBeNull();
    expect(store.temporal.getState().pastStates).toHaveLength(0);
    expect(store.temporal.getState().futureStates).toHaveLength(0);
  });

  it('keeps earlier history steps when a later field edit is cancelled', () => {
    const store = createEditorStore(site);
    const first = store
      .getState()
      .change((current) => setContent(current, hero, ['title'], 'A'), 'a');
    store.getState().endEdit();
    const before = store.getState().site;
    store.getState().change((current) => setContent(current, hero, ['title'], 'AB'), 'b');
    store.getState().cancelEdit();

    expect(first).toBe(true);
    expect(store.getState().site).toBe(before);
    expect(store.temporal.getState().pastStates).toHaveLength(1);
  });

  it('does nothing on cancel when no edit is in progress', () => {
    const store = createEditorStore(site);

    store.getState().cancelEdit();

    expect(store.getState().site).toBe(site);
    expect(store.temporal.getState().pastStates).toHaveLength(0);
  });

  it('refuses a change that takes the page past the size limit', () => {
    const store = createEditorStore(site);
    const huge = { ...site, pad: 'a'.repeat(LIMITS.siteBytes) };

    store.getState().change(() => huge);

    expect(store.getState()).toMatchObject({ site, full: true });
  });

  it('counts the page size byte for byte, with accents, emoji and no sections', () => {
    const bytes = (value: object) => new TextEncoder().encode(JSON.stringify(value)).length;
    const accented = setContent(site, hero, ['title'], 'Ação 🌊 você');
    const empty = { ...site, sections: [] };

    expect(siteBytes(site)).toBe(bytes(site));
    expect(siteBytes(accented)).toBe(bytes(accented));
    expect(siteBytes(accented)).toBe(siteBytes(accented));
    expect(siteBytes(empty)).toBe(bytes(empty));
  });

  it('counts the stored translations in the page size, as the draft row holds them', () => {
    const entry = {
      text: 'a'.repeat(1000),
      sourceHash: '0123456789abcdef',
      status: 'translated',
    } as const;
    const translated = { ...site, translations: { fr: { 'meta.title': entry } } };

    expect(siteBytes(translated)).toBe(new TextEncoder().encode(JSON.stringify(translated)).length);
    expect(siteBytes(translated)).toBeGreaterThan(siteBytes(site) + 1000);
  });

  it('accepts a text that fills the page up to the limit and refuses one byte more', () => {
    const unpadded = { ...site, pad: '' };
    const fill = LIMITS.siteBytes - siteBytes(unpadded) - 2;
    const tight = { ...site, pad: 'a'.repeat(fill) };
    const store = createEditorStore(tight);

    const reached = store
      .getState()
      .change((current) => setContent(current, hero, ['title'], `${title(current) ?? ''}ab`));
    const reachedSize = siteBytes(store.getState().site);
    const passed = store
      .getState()
      .change((current) => setContent(current, hero, ['title'], `${title(current) ?? ''}c`));

    expect(reached).toBe(true);
    expect(reachedSize).toBe(LIMITS.siteBytes);
    expect(passed).toBe(false);
    expect(store.getState().full).toBe(true);
  });
});

describe('parts that leave the page', () => {
  const hidden = (value: Site, type: string) =>
    section(value, type).hide as Record<string, boolean | undefined>;

  it('takes a part off the page and brings it back', () => {
    const off = setHidden(site, hero, 'titulo', true);
    expect(hidden(off, 'hero').titulo).toBe(true);
    expect(hidden(setHidden(off, hero, 'titulo', false), 'hero')).toEqual({});
  });

  it('returns the same object when nothing changes', () => {
    expect(setHidden(site, hero, 'titulo', false)).toBe(site);
    const off = setHidden(site, hero, 'titulo', true);
    expect(setHidden(off, hero, 'titulo', true)).toBe(off);
  });

  it('ignores a part the section does not have', () => {
    expect(setHidden(site, benefits, 'selo', true)).toBe(site);
    expect(setHidden(site, benefits, 'constructor', true)).toBe(site);
  });

  it('ignores an unknown section', () => {
    expect(setHidden(site, 'nope', 'titulo', true)).toBe(site);
  });
});

describe('moved parts', () => {
  const offsets = (value: Site, type: string) =>
    section(value, type).offsets as Record<string, { x: number; y: number } | undefined>;

  it('stores a move as integers and drops the entry when the part is back at zero', () => {
    const moved = setOffset(site, hero, 'titulo', { x: 24, y: -8 });
    expect(offsets(moved, 'hero')).toEqual({ titulo: { x: 24, y: -8 } });
    expect(offsets(setOffset(moved, hero, 'titulo', { x: 0, y: -0 }), 'hero')).toEqual({});
  });

  it('keeps the other parts when one part moves', () => {
    const both = setOffset(setOffset(site, hero, 'titulo', { x: 4, y: 0 }), hero, 'selo', {
      x: 0,
      y: 4,
    });
    expect(offsets(both, 'hero')).toEqual({ titulo: { x: 4, y: 0 }, selo: { x: 0, y: 4 } });
  });

  it.each([
    ['a value past the limit', 'titulo', { x: LIMITS.offset + 1, y: 0 }],
    ['a fraction', 'titulo', { x: 1.5, y: 0 }],
    ['a part the editor does not move', 'btn2', { x: 4, y: 4 }],
    ['a part the section type lacks', 'midia', { x: 4, y: 4 }],
  ])('refuses %s', (_, part, offset) => {
    const target = part === 'midia' ? benefits : hero;
    expect(setOffset(site, target, part, offset)).toBe(site);
  });

  it('accepts both ends of the range', () => {
    const edge = { x: -LIMITS.offset, y: LIMITS.offset };
    expect(offsets(setOffset(site, hero, 'texto', edge), 'hero').texto).toEqual(edge);
  });

  it('returns the same object when nothing changes and ignores an unknown section', () => {
    expect(setOffset(site, hero, 'titulo', { x: 0, y: 0 })).toBe(site);
    expect(setOffset(site, 'nope', 'titulo', { x: 4, y: 4 })).toBe(site);
  });
});

describe('layers and item positions kept by edits', () => {
  const withOffsets = (
    value: Site,
    id: string,
    offsets: Record<string, { x: number; y: number; layer?: number }>,
  ): Site => ({
    ...value,
    sections: value.sections.map((entry) => (entry.id === id ? { ...entry, offsets } : entry)),
  });
  const stored = (value: Site, id: string) =>
    value.sections.find((entry) => entry.id === id)?.offsets as Record<string, object | undefined>;
  const card = section(site, 'benefits').items[0]?.id ?? '';

  it('keeps the layer of a part when it moves', () => {
    const layered = withOffsets(site, hero, { titulo: { x: 4, y: 4, layer: 3 } });
    expect(stored(setOffset(layered, hero, 'titulo', { x: 9, y: 0 }), hero)).toEqual({
      titulo: { x: 9, y: 0, layer: 3 },
    });
  });

  it('keeps a part that only has a layer when its position goes back to zero', () => {
    const layered = withOffsets(site, hero, { titulo: { x: 4, y: 4, layer: 3 } });
    expect(stored(setOffset(layered, hero, 'titulo', { x: 0, y: 0 }), hero)).toEqual({
      titulo: { x: 0, y: 0, layer: 3 },
    });
  });

  it('takes a new layer and drops the entry when position and layer are both zero', () => {
    const layered = setOffset(site, hero, 'titulo', { x: 0, y: 0, layer: -2 });
    expect(stored(layered, hero)).toEqual({ titulo: { x: 0, y: 0, layer: -2 } });
    expect(stored(setOffset(layered, hero, 'titulo', { x: 0, y: 0, layer: 0 }), hero)).toEqual({});
  });

  it('writes the same keys in the same order after moving a part away and back', () => {
    const both = setOffset(setOffset(site, hero, 'titulo', { x: 1, y: 1 }), hero, 'selo', {
      x: 2,
      y: 2,
    });
    const away = setOffset(both, hero, 'titulo', { x: 0, y: 0 });
    const back = setOffset(away, hero, 'titulo', { x: 1, y: 1 });
    expect(Object.keys(stored(both, hero))).toEqual(['selo', 'titulo']);
    expect(JSON.stringify(back)).toBe(JSON.stringify(both));
  });

  it('drops the position of an item with the item, so the removal is not refused', () => {
    const placed = withOffsets(site, benefits, { [card]: { x: 5, y: 5 }, titulo: { x: 1, y: 1 } });
    const removed = removeItem(placed, benefits, card);
    expect(section(removed, 'benefits').items.some((item) => item.id === card)).toBe(false);
    expect(stored(removed, benefits)).toEqual({ titulo: { x: 1, y: 1 } });
  });
});

describe('setItemOffset', () => {
  const steps = 'steps00001';
  const cards = section(site, 'benefits').items.map((item) => item.id);
  const first = cards[0] ?? '';
  const stored = (value: Site, id: string) =>
    section(value, 'benefits').id === id ? section(value, 'benefits').offsets : {};

  it('stores a card position and layer, and drops both when the card is back', () => {
    const placed = setItemOffset(site, benefits, first, { x: 12, y: -3, layer: 2 });
    expect(stored(placed, benefits)).toEqual({ [first]: { x: 12, y: -3, layer: 2 } });
    const home = setItemOffset(placed, benefits, first, { x: 0, y: 0, layer: 0 });
    expect(stored(home, benefits)).toEqual({});
    expect(JSON.stringify(home)).toBe(JSON.stringify(site));
  });

  it('keeps the layer when only the position changes and the position when only the layer does', () => {
    const layered = setItemOffset(site, benefits, first, { x: 5, y: 5, layer: 4 });
    expect(stored(setItemOffset(layered, benefits, first, { x: 9, y: 0 }), benefits)).toEqual({
      [first]: { x: 9, y: 0, layer: 4 },
    });
    expect(
      stored(setItemOffset(layered, benefits, first, { x: 5, y: 5, layer: -10 }), benefits),
    ).toEqual({ [first]: { x: 5, y: 5, layer: -10 } });
  });

  it('keeps part positions and other cards when one card moves', () => {
    const base = setOffset(site, benefits, 'titulo', { x: 4, y: 4 });
    const both = setItemOffset(
      setItemOffset(base, benefits, first, { x: 1, y: 1 }),
      benefits,
      cards[1] ?? '',
      { x: 2, y: 2 },
    );
    const byName = (a: string, b: string) => a.localeCompare(b);
    expect(Object.keys(stored(both, benefits)).toSorted(byName)).toEqual(
      ['titulo', first, cards[1] ?? ''].toSorted(byName),
    );
  });

  it.each([
    ['a value past the limit', { x: LIMITS.offset + 1, y: 0 }],
    ['a fraction', { x: 1.5, y: 0 }],
    ['a layer past the limit', { x: 0, y: 0, layer: LIMITS.layer + 1 }],
    ['a fractional layer', { x: 0, y: 0, layer: 0.5 }],
  ])('refuses %s', (_, offset) => {
    expect(setItemOffset(site, benefits, first, offset)).toBe(site);
  });

  it('accepts both ends of the position and layer range', () => {
    const edge = { x: -LIMITS.offset, y: LIMITS.offset, layer: -LIMITS.layer };
    expect(stored(setItemOffset(site, benefits, first, edge), benefits)).toEqual({ [first]: edge });
  });

  it('ignores an unknown item, a section type that does not move items and an unknown section', () => {
    expect(setItemOffset(site, benefits, 'nope', { x: 4, y: 4 })).toBe(site);
    expect(setItemOffset(site, benefits, 'titulo', { x: 4, y: 4 })).toBe(site);
    expect(setItemOffset(site, hero, 'titulo', { x: 4, y: 4 })).toBe(site);
    expect(setItemOffset(site, 'nope', first, { x: 4, y: 4 })).toBe(site);
    expect(setItemOffset(site, steps, first, { x: 4, y: 4 })).toBe(site);
  });

  it('returns the same object when nothing changes', () => {
    expect(setItemOffset(site, benefits, first, { x: 0, y: 0 })).toBe(site);
  });
});

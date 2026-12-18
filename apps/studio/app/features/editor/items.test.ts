import { LIMITS, siteSchema, type Site } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { defaultSite } from '../../sites/default-site.ts';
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
  type Plan,
} from './items.ts';
import { newSectionId } from './ops.ts';
import { createEditorStore } from './store.ts';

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

describe('editor history and size', () => {
  it('groups the keystrokes of one field into one undo step', () => {
    const store = createEditorStore(site);
    const type = (value: string) => {
      store.getState().change((current) => setContent(current, hero, ['title'], value), 'title');
    };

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
    const store = createEditorStore(site);
    const type = (value: string) => {
      store.getState().change((current) => setContent(current, hero, ['title'], value), 'title');
    };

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
    const first = store.getState().change((current) => setContent(current, hero, ['title'], 'A'), 'a');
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

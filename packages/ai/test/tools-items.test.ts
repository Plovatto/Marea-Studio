import { LIMITS, type Site } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  applied,
  BENEFITS,
  buildSection,
  expectRefused,
  FAQ,
  fixtureSite,
  HERO,
  makeContext,
  MISSING_ID,
  PRICING,
  sectionIn,
  siteWith,
} from './tools-fixture.ts';

const site = fixtureSite();
const itemIds = (value: Site, sectionId: string) =>
  sectionIn(value, sectionId).items.map((item) => item.id);
const PLAN_ONE = 'plan00000001';
const PLAN_TWO = 'plan00000002';

const fillTo = (sectionId: string, count: number, item: object) => {
  const ctx = makeContext();
  let next = site;
  while (itemIds(next, sectionId).length < count) {
    next = applied(next, 'add_item', { sectionId, item }, ctx);
  }
  return next;
};

describe('add_item', () => {
  it('appends a benefit with a fresh id', () => {
    const next = applied(site, 'add_item', {
      sectionId: BENEFITS,
      item: { title: ' Fast ', text: 'Very fast' },
    });
    expect(sectionIn(next, BENEFITS).items.at(-1)).toEqual({
      id: 'new00000001',
      title: 'Fast',
      text: 'Very fast',
    });
  });

  it('inserts after the given item', () => {
    const next = applied(site, 'add_item', {
      sectionId: BENEFITS,
      afterItemId: 'item00000001',
      item: { title: 'Second', text: 'Body' },
    });
    expect(itemIds(next, BENEFITS)).toEqual([
      'item00000001',
      'new00000001',
      'item00000002',
      'item00000003',
    ]);
  });

  it('adds the item types of the other lists', () => {
    expect(
      sectionIn(
        applied(site, 'add_item', { sectionId: FAQ, item: { question: 'Q?', answer: 'A.' } }),
        FAQ,
      ).items,
    ).toHaveLength(3);
    const quotes = siteWith([buildSection('card_stack', 'stack00001')]);
    const quoted = applied(quotes, 'add_item', {
      sectionId: 'stack00001',
      item: { text: 'Nice', author: 'Bia' },
    });
    expect(sectionIn(quoted, 'stack00001').items).toHaveLength(2);
    const wheel = siteWith([buildSection('prize_wheel', 'wheel00001')]);
    const prized = applied(wheel, 'add_item', { sectionId: 'wheel00001', item: { prize: 'Gift' } });
    expect(sectionIn(prized, 'wheel00001').items).toHaveLength(3);
    const tags = siteWith([buildSection('gravity_tags', 'tags000001')]);
    const tagged = applied(tags, 'add_item', { sectionId: 'tags000001', item: { text: 'new' } });
    expect(sectionIn(tagged, 'tags000001').items).toHaveLength(2);
  });

  it('adds a testimonial with an author and refuses one without', () => {
    const wall = siteWith([buildSection('testimonials', 'testi00002')]);
    const added = applied(wall, 'add_item', {
      sectionId: 'testi00002',
      item: { text: 'Nice', author: 'Bia' },
    });
    expect(sectionIn(added, 'testi00002').items).toHaveLength(2);
    expectRefused(
      wall,
      'add_item',
      { sectionId: 'testi00002', item: { text: 'Nice', author: '' } },
      'ai.tool_rejected',
    );
  });

  it('accepts the 12th benefit and refuses the 13th', () => {
    const full = fillTo(BENEFITS, LIMITS.benefits, { title: 'More', text: 'Body' });
    expect(itemIds(full, BENEFITS)).toHaveLength(LIMITS.benefits);
    expectRefused(
      full,
      'add_item',
      { sectionId: BENEFITS, item: { title: 'One too many', text: 'Body' } },
      'ai.tool_rejected',
    );
  });

  it('refuses items in a section without a list', () => {
    expectRefused(
      site,
      'add_item',
      { sectionId: HERO, item: { title: 'x', text: 'y' } },
      'ai.tool_rejected',
    );
  });

  it('refuses an item missing a required field', () => {
    expectRefused(
      site,
      'add_item',
      { sectionId: BENEFITS, item: { text: 'No title' } },
      'ai.tool_rejected',
    );
  });

  it('refuses a field of another item type', () => {
    expectRefused(
      site,
      'add_item',
      { sectionId: BENEFITS, item: { title: 'x', answer: 'y' } },
      'ai.tool_args_invalid',
    );
  });

  it('accepts and refuses the text boundaries', () => {
    const title = 'x'.repeat(LIMITS.title);
    const text = 'y'.repeat(LIMITS.text);
    const next = applied(site, 'add_item', { sectionId: BENEFITS, item: { title, text } });
    expect(sectionIn(next, BENEFITS).items.at(-1)).toMatchObject({ title, text });
    for (const item of [{ title: title + 'x' }, { title: 'x', text: text + 'y' }]) {
      expectRefused(site, 'add_item', { sectionId: BENEFITS, item }, 'ai.tool_args_invalid');
    }
  });

  it('refuses unknown fields and markup attributes', () => {
    for (const item of [
      { title: 'x', html: '<b>' },
      { title: 'x', style: 'color:red' },
    ]) {
      expectRefused(site, 'add_item', { sectionId: BENEFITS, item }, 'ai.tool_args_invalid');
    }
    expectRefused(
      site,
      'add_item',
      { sectionId: BENEFITS, item: { title: 'x', text: 'y' }, class: 'wide' },
      'ai.tool_args_invalid',
    );
  });

  it('refuses a missing section or anchor', () => {
    expectRefused(
      site,
      'add_item',
      { sectionId: MISSING_ID, item: { title: 'x', text: 'y' } },
      'ai.tool_target_missing',
    );
    expectRefused(
      site,
      'add_item',
      { sectionId: BENEFITS, afterItemId: MISSING_ID, item: { title: 'x', text: 'y' } },
      'ai.tool_target_missing',
    );
    expectRefused(
      site,
      'add_item',
      { sectionId: BENEFITS, afterItemId: 'ask00000001', item: { title: 'x', text: 'y' } },
      'ai.tool_target_missing',
    );
  });

  it('keeps markup as plain text', () => {
    const title = '<img src=x onerror=alert(1)>';
    const next = applied(site, 'add_item', { sectionId: BENEFITS, item: { title, text: '' } });
    expect(sectionIn(next, BENEFITS).items.at(-1)).toMatchObject({ title });
  });
});

describe('plans', () => {
  const plan = { name: 'Team', buttonText: 'Join' };

  it('fills the plan defaults and builds the button', () => {
    const next = applied(site, 'add_item', { sectionId: PRICING, item: plan });
    expect(sectionIn(next, PRICING).items.at(-1)).toEqual({
      id: 'new00000001',
      name: 'Team',
      price: { type: 'on_request' },
      period: 'month',
      features: [],
      highlighted: false,
      button: { text: 'Join' },
    });
  });

  it('refuses a plan without a button text', () => {
    expectRefused(
      site,
      'add_item',
      { sectionId: PRICING, item: { name: 'Team' } },
      'ai.tool_args_invalid',
    );
  });

  it('accepts the 4th plan and refuses the 5th', () => {
    const full = fillTo(PRICING, LIMITS.plans, plan);
    expect(itemIds(full, PRICING)).toHaveLength(LIMITS.plans);
    expectRefused(full, 'add_item', { sectionId: PRICING, item: plan }, 'ai.tool_rejected');
  });

  it('refuses a second highlighted plan, on add and on update', () => {
    expectRefused(
      site,
      'add_item',
      { sectionId: PRICING, item: { ...plan, highlighted: true } },
      'ai.tool_rejected',
    );
    expectRefused(
      site,
      'update_item',
      { sectionId: PRICING, itemId: PLAN_ONE, changes: { highlighted: true } },
      'ai.tool_rejected',
    );
  });

  it('moves the highlight when the old one is cleared first', () => {
    const cleared = applied(site, 'update_item', {
      sectionId: PRICING,
      itemId: PLAN_TWO,
      changes: { highlighted: false },
    });
    const moved = applied(cleared, 'update_item', {
      sectionId: PRICING,
      itemId: PLAN_ONE,
      changes: { highlighted: true },
    });
    expect(
      sectionIn(moved, PRICING).items.map((item) => 'highlighted' in item && item.highlighted),
    ).toEqual([true, false]);
  });

  it('refuses mixed currencies and accepts the same one', () => {
    const euro = { ...plan, price: { type: 'amount', amount_minor: 500, currency: 'EUR' } };
    expectRefused(site, 'add_item', { sectionId: PRICING, item: euro }, 'ai.tool_rejected');
    const real = { ...plan, price: { type: 'amount', amount_minor: 500, currency: 'BRL' } };
    expect(
      itemIds(applied(site, 'add_item', { sectionId: PRICING, item: real }), PRICING),
    ).toHaveLength(3);
    const free = { ...plan, price: { type: 'on_request' } };
    expect(
      itemIds(applied(site, 'add_item', { sectionId: PRICING, item: free }), PRICING),
    ).toHaveLength(3);
  });

  it.each([0, LIMITS.priceMinor])('accepts the price %i', (amount_minor) => {
    const price = { type: 'amount', amount_minor, currency: 'BRL' };
    const next = applied(site, 'add_item', { sectionId: PRICING, item: { ...plan, price } });
    expect(sectionIn(next, PRICING).items.at(-1)).toMatchObject({ price });
  });

  it.each([-1, LIMITS.priceMinor + 1, 1.5, '10'])('refuses the price %j', (amount_minor) => {
    const price = { type: 'amount', amount_minor, currency: 'BRL' };
    expectRefused(
      site,
      'add_item',
      { sectionId: PRICING, item: { ...plan, price } },
      'ai.tool_args_invalid',
    );
  });

  it('accepts 12 features and refuses 13', () => {
    const features = Array.from(
      { length: LIMITS.planFeatures },
      (_unused, index) => `F${String(index)}`,
    );
    const next = applied(site, 'add_item', { sectionId: PRICING, item: { ...plan, features } });
    expect(sectionIn(next, PRICING).items.at(-1)).toMatchObject({ features });
    expectRefused(
      site,
      'add_item',
      { sectionId: PRICING, item: { ...plan, features: [...features, 'F12'] } },
      'ai.tool_args_invalid',
    );
  });

  it('keeps the button link when only the button text changes', () => {
    const linked: Site = {
      ...site,
      sections: site.sections.map((section) =>
        section.type === 'pricing'
          ? {
              ...section,
              items: section.items.map((item) =>
                item.id === PLAN_ONE
                  ? { ...item, button: { ...item.button, targetSectionId: HERO } }
                  : item,
              ),
            }
          : section,
      ),
    };
    const next = applied(linked, 'update_item', {
      sectionId: PRICING,
      itemId: PLAN_ONE,
      changes: { buttonText: 'Start' },
    });
    expect(sectionIn(next, PRICING).items[0]).toMatchObject({
      button: { text: 'Start', targetSectionId: HERO },
    });
  });
});

describe('update_item', () => {
  const edit = (changes: object, itemId = 'item00000002', sectionId = BENEFITS) => ({
    sectionId,
    itemId,
    changes,
  });

  it('changes only the fields sent', () => {
    const next = applied(site, 'update_item', edit({ title: 'Better' }));
    const [first, second, third] = sectionIn(next, BENEFITS).items;
    expect(first).toEqual(sectionIn(site, BENEFITS).items[0]);
    expect(second).toEqual({ id: 'item00000002', title: 'Better', text: 'Text 2' });
    expect(third).toEqual(sectionIn(site, BENEFITS).items[2]);
  });

  it('accepts and refuses the text boundaries', () => {
    const text = 'z'.repeat(LIMITS.text);
    expect(
      sectionIn(applied(site, 'update_item', edit({ text })), BENEFITS).items[1],
    ).toMatchObject({ text });
    expectRefused(site, 'update_item', edit({ text: text + 'z' }), 'ai.tool_args_invalid');
    expectRefused(site, 'update_item', edit({ title: '' }), 'ai.tool_args_invalid');
  });

  it('refuses a field the item does not have', () => {
    expectRefused(site, 'update_item', edit({ author: 'Ana' }), 'ai.tool_rejected');
    expectRefused(site, 'update_item', edit({ highlighted: true }), 'ai.tool_rejected');
  });

  it.each([[{}], [{ title: undefined }], [{ html: 'x' }], [{ title: 'x', class: 'y' }]])(
    'refuses changes %j',
    (changes) => {
      expectRefused(site, 'update_item', edit(changes), 'ai.tool_args_invalid');
    },
  );

  it('refuses an item of another section or a missing one', () => {
    expectRefused(
      site,
      'update_item',
      edit({ title: 'x' }, 'ask00000001'),
      'ai.tool_target_missing',
    );
    expectRefused(site, 'update_item', edit({ title: 'x' }, MISSING_ID), 'ai.tool_target_missing');
    expectRefused(
      site,
      'update_item',
      edit({ title: 'x' }, 'item00000002', MISSING_ID),
      'ai.tool_target_missing',
    );
  });
});

describe('remove_item', () => {
  it('removes one item and keeps the order of the rest', () => {
    const next = applied(site, 'remove_item', { sectionId: BENEFITS, itemId: 'item00000002' });
    expect(itemIds(next, BENEFITS)).toEqual(['item00000001', 'item00000003']);
  });

  it('drops the position of the removed item and keeps the others', () => {
    const placed: Site = {
      ...site,
      sections: site.sections.map((entry) =>
        entry.id === BENEFITS
          ? {
              ...entry,
              offsets: { item00000002: { x: 3, y: 3 }, item00000001: { x: 1, y: 1, layer: 2 } },
            }
          : entry,
      ),
    };
    const next = applied(placed, 'remove_item', { sectionId: BENEFITS, itemId: 'item00000002' });
    expect(itemIds(next, BENEFITS)).toEqual(['item00000001', 'item00000003']);
    expect(next.sections.find((entry) => entry.id === BENEFITS)?.offsets).toEqual({
      item00000001: { x: 1, y: 1, layer: 2 },
    });
  });

  it('refuses to empty a list below its minimum', () => {
    const one = applied(
      applied(site, 'remove_item', { sectionId: BENEFITS, itemId: 'item00000001' }),
      'remove_item',
      { sectionId: BENEFITS, itemId: 'item00000002' },
    );
    expect(itemIds(one, BENEFITS)).toEqual(['item00000003']);
    expectRefused(
      one,
      'remove_item',
      { sectionId: BENEFITS, itemId: 'item00000003' },
      'ai.tool_rejected',
    );
  });

  it('keeps two prizes on the wheel', () => {
    const wheel = siteWith([buildSection('prize_wheel', 'wheel00001')]);
    expectRefused(
      wheel,
      'remove_item',
      { sectionId: 'wheel00001', itemId: 'prize00001' },
      'ai.tool_rejected',
    );
  });

  it('refuses a missing section or item', () => {
    expectRefused(
      site,
      'remove_item',
      { sectionId: BENEFITS, itemId: MISSING_ID },
      'ai.tool_target_missing',
    );
    expectRefused(
      site,
      'remove_item',
      { sectionId: MISSING_ID, itemId: 'item00000001' },
      'ai.tool_target_missing',
    );
  });

  it('refuses extra fields', () => {
    expectRefused(
      site,
      'remove_item',
      { sectionId: BENEFITS, itemId: 'item00000001', force: true },
      'ai.tool_args_invalid',
    );
  });
});

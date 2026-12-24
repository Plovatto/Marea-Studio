import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import { isKnownVersion, isNewer, migrate, SiteError } from '../migrations/index.ts';
import {
  LIMITS,
  MOVABLE_ITEM_TYPES,
  publishedSite,
  SITE_VERSION,
  siteSchema,
  type Site,
} from '../src/index.ts';

const BENEFITS = 'sections.1';
const PRICING = 'sections.3';
const CONTACT = 'sections.17';
const CARD = 'item000001';
const PLAN = 'plan000001';

function siteWith(path: string, value: unknown) {
  const site: unknown = structuredClone(example);
  const keys = path.split('.');
  const last = keys.pop() ?? '';
  const parent = keys.reduce((node, key) => (node as Record<string, unknown>)[key], site);
  (parent as Record<string, unknown>)[last] = value;
  return site;
}

const accepts = (path: string, offsets: unknown) =>
  siteSchema.safeParse(siteWith(`${path}.offsets`, offsets)).success;

const at = (x: number, y: number, layer?: number) => ({
  x,
  y,
  ...(layer === undefined ? {} : { layer }),
});

const typeOf = (index: number) => {
  const section = siteSchema.parse(example).sections[index];
  if (!section) throw new Error('fixture');
  return section;
};

describe('item offsets', () => {
  it('accepts a position for a card, a plan and a part together', () => {
    expect(accepts(BENEFITS, { [CARD]: at(24, -8), titulo: at(4, 4) })).toBe(true);
    expect(accepts(PRICING, { [PLAN]: at(-2000, 2000) })).toBe(true);
  });

  it.each(MOVABLE_ITEM_TYPES)('takes the item ids of a %s section', (type) => {
    const index = example.sections.findIndex((section) => section.type === type);
    const item = example.sections[index]?.items[0]?.id;
    expect(item).toBeDefined();
    expect(accepts(`sections.${String(index)}`, { [String(item)]: at(8, 8) })).toBe(true);
  });

  it.each(['card_stack', 'card_fan', 'carousel', 'prize_wheel', 'gravity_tags', 'contact'])(
    'rejects an item id of a %s section',
    (type) => {
      const index = example.sections.findIndex((section) => section.type === type);
      const item = example.sections[index]?.items[0]?.id;
      expect(item).toBeDefined();
      expect(accepts(`sections.${String(index)}`, { [String(item)]: at(8, 8) })).toBe(false);
    },
  );

  it.each([
    [{ x: 2001, y: 0 }],
    [{ x: -2001, y: 0 }],
    [{ x: 0, y: 2001 }],
    [{ x: 0, y: -2001 }],
    [{ x: 1.5, y: 0 }],
    [{ x: Number.NaN, y: 0 }],
    [{ x: '4', y: 0 }],
    [{ x: 0 }],
    [{ x: 0, y: 0, z: 1 }],
    [null],
  ])('rejects the item position %j', (offset) => {
    expect(accepts(BENEFITS, { [CARD]: offset })).toBe(false);
  });

  it('accepts the exact range of every value', () => {
    for (const value of [-2000, 0, 2000])
      expect(accepts(BENEFITS, { [CARD]: at(value, value) })).toBe(true);
  });

  it.each([
    ['an id that is not in the section', { aaaaaaaaaa: at(1, 1) }],
    ['an id of another section', { plan000001: at(1, 1) }],
    ['a part the type does not have', { midia: at(1, 1) }],
    ['a free element id', { freebutton1: at(1, 1) }],
    ['an empty key', { '': at(1, 1) }],
    ['a list of positions', [at(1, 1)]],
  ])('rejects %s', (_name, offsets) => {
    expect(accepts(BENEFITS, offsets)).toBe(false);
  });

  it('keeps the last value of a repeated key, so a key can never be doubled', () => {
    const text = `{"${CARD}":{"x":1,"y":1},"${CARD}":{"x":9,"y":9}}`;
    const parsed = siteSchema.parse(siteWith(`${BENEFITS}.offsets`, JSON.parse(text) as unknown));
    const section = parsed.sections[1];
    expect(Object.keys(section?.offsets ?? {})).toEqual([CARD]);
    expect(section?.offsets[CARD]).toEqual({ x: 9, y: 9 });
  });

  it('never stores a prototype key and does not pollute the prototype', () => {
    const parsed = siteSchema.parse(
      siteWith(`${BENEFITS}.offsets`, JSON.parse('{"__proto__":{"x":1,"y":1}}')),
    );
    expect(Object.keys(parsed.sections[1]?.offsets ?? {})).toEqual([]);
    expect(Reflect.get(Object.prototype, 'x')).toBeUndefined();
  });

  it('refuses a form field position: form fields never move', () => {
    expect(MOVABLE_ITEM_TYPES).not.toContain('contact');
    expect(accepts(CONTACT, { contactfld1: at(1, 1) })).toBe(false);
  });
});

describe('layers', () => {
  it.each([-10, -1, 0, 1, 10])('accepts layer %s', (layer) => {
    expect(accepts(BENEFITS, { [CARD]: at(0, 0, layer), titulo: at(0, 0, layer) })).toBe(true);
  });

  it.each([-11, 11, 0.5, Number.NaN, '3', null, Number.POSITIVE_INFINITY])(
    'rejects layer %s',
    (layer) => {
      expect(accepts(BENEFITS, { [CARD]: { x: 0, y: 0, layer } })).toBe(false);
    },
  );

  it('keeps a position without a layer valid and unchanged', () => {
    const parsed = siteSchema.parse(siteWith(`${BENEFITS}.offsets`, { [CARD]: at(3, 4) }));
    expect(parsed.sections[1]?.offsets[CARD]).toEqual({ x: 3, y: 4 });
  });

  it('bounds the layer by one named limit', () => {
    expect(LIMITS.layer).toBe(10);
  });
});

describe('positioned things per section', () => {
  const many = (count: number) =>
    Object.fromEntries(
      Array.from({ length: count }, (_, index) => [
        `n${String(index).padStart(10, '0')}`,
        at(1, 1),
      ]),
    );

  const messages = (count: number) => {
    const result = siteSchema.safeParse(siteWith(`${BENEFITS}.offsets`, many(count)));
    return result.success ? [] : result.error.issues.map((issue) => issue.message);
  };

  it('refuses the 61st thing with its own reason', () => {
    expect(LIMITS.positioned).toBe(60);
    expect(messages(LIMITS.positioned + 1)).toContain('positions too many things');
  });

  it('does not use that reason at exactly 60 things', () => {
    expect(messages(LIMITS.positioned)).not.toContain('positions too many things');
  });

  it('keeps every real section far below the cap', () => {
    const biggest = Math.max(LIMITS.benefits, LIMITS.questions, LIMITS.testimonials) + 6;
    expect(biggest).toBeLessThanOrEqual(LIMITS.positioned);
  });
});

describe('old sites', () => {
  it('parse unchanged with the new rules', () => {
    expect(siteSchema.parse(structuredClone(example))).toEqual(example);
  });

  it('keep their part offsets exactly', () => {
    const old = { titulo: { x: 24, y: -8 }, texto: { x: 0, y: 4 } };
    const parsed = siteSchema.parse(siteWith(`${BENEFITS}.offsets`, old));
    expect(parsed.sections[1]?.offsets).toEqual(old);
  });
});

describe('schema version step', () => {
  const v1 = { ...structuredClone(example), schemaVersion: 1 };

  it('moves a version 1 site to the current version without touching anything else', () => {
    const migrated = migrate(v1);
    expect(migrated.schemaVersion).toBe(SITE_VERSION);
    expect(migrated).toEqual({ ...v1, schemaVersion: SITE_VERSION });
  });

  it('leaves a current site as it is', () => {
    expect(migrate(structuredClone(example))).toEqual(example);
  });

  it('keeps part offsets of a version 1 site', () => {
    const offsets = { titulo: { x: 5, y: 6 } };
    const site = { ...v1, sections: v1.sections.map((section) => ({ ...section, offsets })) };
    expect(migrate(site).sections[1]?.offsets).toEqual(offsets);
  });

  it.each([0, 1.5, '1', null])('refuses version %s', (version) => {
    expect(() => migrate({ ...structuredClone(example), schemaVersion: version })).toThrow(
      new SiteError('UNSUPPORTED_VERSION'),
    );
  });

  it.each([4, 99])('names version %s as newer than this code', (version) => {
    expect(() => migrate({ ...structuredClone(example), schemaVersion: version })).toThrow(
      new SiteError('NEWER_VERSION'),
    );
    expect(isNewer(version)).toBe(true);
  });

  it('refuses a version 1 site that is invalid', () => {
    expect(() => migrate({ ...v1, sections: 'nope' })).toThrow(new SiteError('INVALID'));
  });

  it('knows the versions it can read', () => {
    expect(isKnownVersion(1)).toBe(true);
    expect(isKnownVersion(SITE_VERSION)).toBe(true);
    expect(isKnownVersion(0)).toBe(false);
    expect(isKnownVersion('2')).toBe(false);
  });
});

describe('publishing', () => {
  const withGone = (): Site => {
    const site = siteSchema.parse(structuredClone(example));
    const section = typeOf(1);
    return {
      ...site,
      sections: site.sections.map((entry) =>
        entry.id === section.id
          ? { ...entry, offsets: { [CARD]: at(1, 1), gone000000000: at(2, 2), titulo: at(3, 3) } }
          : entry,
      ),
    };
  };

  it('drops the positions of items that no longer exist and keeps the rest', () => {
    const published = publishedSite(withGone());
    expect(published.sections[1]?.offsets).toEqual({ [CARD]: at(1, 1), titulo: at(3, 3) });
  });

  it('changes nothing in a section that has no orphan', () => {
    const site = siteSchema.parse(structuredClone(example));
    expect(publishedSite(site).sections[1]).toEqual(site.sections[1]);
  });

  it('gives a site that passes the schema', () => {
    expect(siteSchema.safeParse(publishedSite(withGone())).success).toBe(true);
  });

  it('is exactly the draft when every position points at something', () => {
    const site = siteSchema.parse(siteWith(`${BENEFITS}.offsets`, { [CARD]: at(7, 7, 2) }));
    expect(publishedSite(site).sections[1]).toEqual(site.sections[1]);
  });
});

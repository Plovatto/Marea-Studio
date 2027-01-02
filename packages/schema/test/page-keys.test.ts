import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json';
import { hasKeyList, PAGE_KEYS, SECTION_KEYS, siteSchema, type Site } from '../src/index.ts';
import type { KeyList } from '../src/object-shape.ts';

const site = siteSchema.parse(example);

const NESTED = ['meta', 'theme', 'nav', 'i18n', 'customStyles'] as const;

interface Level {
  name: string;
  part: Record<string, unknown>;
  keys: KeyList;
  rebuild: (part: unknown) => unknown;
}

const withSection = (id: string, change: (section: Site['sections'][number]) => unknown) =>
  site.sections.map((section) => (section.id === id ? change(section) : section));

const levels: Level[] = [
  { name: 'site', part: site, keys: PAGE_KEYS.site, rebuild: (part) => part },
  ...NESTED.map((name) => ({
    name,
    part: site[name],
    keys: PAGE_KEYS[name],
    rebuild: (part: unknown) => ({ ...site, [name]: part }),
  })),
  ...site.sections.flatMap((section) => {
    const keys = SECTION_KEYS.get(section.type);
    if (keys === undefined) return [];
    return [
      {
        name: `${section.type} section`,
        part: section,
        keys: keys.section,
        rebuild: (part: unknown) => ({ ...site, sections: withSection(section.id, () => part) }),
      },
      {
        name: `${section.type} content`,
        part: section.content,
        keys: keys.content,
        rebuild: (part: unknown) => ({
          ...site,
          sections: withSection(section.id, (current) => ({ ...current, content: part })),
        }),
      },
    ];
  }),
];

const without = (part: Record<string, unknown>, key: string) =>
  Object.fromEntries(Object.entries(part).filter(([name]) => name !== key));

describe('the keys the published page reader accepts', () => {
  it('cover every section type of the schema', () => {
    expect(new Set(SECTION_KEYS.keys())).toEqual(
      new Set(site.sections.map((section) => section.type)),
    );
  });

  it.each(levels.map((level) => [level.name, level] as const))(
    'accept the %s of a parsed site and refuse a key the schema does not have',
    (_name, { part, keys }) => {
      expect(hasKeyList(part, keys)).toBe(true);
      expect(hasKeyList({ ...part, unlisted: 'x' }, keys)).toBe(false);
    },
  );

  it.each(levels.map((level) => [level.name, level] as const))(
    'accept in the %s every optional key the example leaves out',
    (_name, { part, keys }) => {
      const absent = keys.all.filter((key) => !Object.hasOwn(part, key));

      for (const key of absent) {
        expect(keys.required).not.toContain(key);
        expect(hasKeyList({ ...part, [key]: null }, keys)).toBe(true);
      }
    },
  );

  it.each(levels.map((level) => [level.name, level] as const))(
    'require in the %s exactly the keys the schema cannot do without',
    (_name, { part, keys, rebuild }) => {
      for (const key of Object.keys(part)) {
        const rest = without(part, key);
        const required = keys.required.includes(key);

        expect(hasKeyList(rest, keys)).toBe(!required);
        expect(siteSchema.safeParse(rebuild(rest)).success).toBe(!required);
      }
    },
  );
});

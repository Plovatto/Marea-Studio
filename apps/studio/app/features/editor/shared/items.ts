import {
  LIMITS,
  MOVABLE_ITEM_TYPES,
  MOVABLE_PARTS,
  sectionForm,
  sectionSchema,
  type Offset,
  type Site,
  withoutOffsets,
} from '@marea/schema';
import { createSection, newContactField, type Section } from '../../../lib/sections.ts';
import { replaceSection } from './ops.ts';

export type Item = Section['items'][number];
export type Plan = Extract<Section, { type: 'pricing' }>['items'][number];
export type ContactField = Extract<Section, { type: 'contact' }>['items'][number];
type Currency = Extract<Plan['price'], { type: 'amount' }>['currency'];

const AMOUNT = /^(\d{1,9})(?:[.,](\d{0,2}))?$/;
const EURO_LANGUAGES = new Set(['es', 'fr', 'de', 'it', 'nl']);

export function editSection(site: Site, id: string, update: (section: Section) => unknown): Site {
  return replaceSection(site, id, (section) => {
    const parsed = sectionSchema.safeParse(update(section));
    if (!parsed.success) return section;
    return JSON.stringify(parsed.data) === JSON.stringify(section) ? section : parsed.data;
  });
}

export function withValue(target: object, path: readonly string[], value: unknown): object {
  const [key, ...rest] = path;
  if (key === undefined) return target;
  const child = (target as Record<string, unknown>)[key];
  return { ...target, [key]: rest.length ? withValue(child as object, rest, value) : value };
}

export const valueAt = (target: object, path: readonly string[]) =>
  path.reduce<unknown>((value, key) => (value as Record<string, unknown>)[key], target);

export const setContent = (site: Site, id: string, path: readonly string[], value: unknown) =>
  editSection(site, id, (section) => ({
    ...section,
    content: withValue(section.content, path, value),
  }));

export const setHidden = (site: Site, id: string, part: string, hidden: boolean) =>
  editSection(site, id, (section) => {
    const current = section.hide as Record<string, boolean | undefined>;
    if (Boolean(current[part]) === hidden) return section;
    const kept = Object.entries(current).filter(([key]) => key !== part);
    return { ...section, hide: Object.fromEntries(hidden ? [...kept, [part, true]] : kept) };
  });

const withOffset = (section: Section, key: string, offset: Offset) => {
  const current = section.offsets as Partial<Record<string, Offset>>;
  const kept = Object.entries(current).filter(([name]) => name !== key);
  const x = offset.x || 0;
  const y = offset.y || 0;
  const layer = offset.layer ?? current[key]?.layer ?? 0;
  const placed: Offset = layer === 0 ? { x, y } : { x, y, layer };
  const entries: [string, Offset | undefined][] =
    x === 0 && y === 0 && layer === 0 ? kept : [...kept, [key, placed]];
  return {
    ...section,
    offsets: Object.fromEntries(entries.toSorted(([a], [b]) => Number(a > b) - Number(a < b))),
  };
};

export const setOffset = (site: Site, id: string, part: string, offset: Offset) =>
  editSection(site, id, (section) =>
    (MOVABLE_PARTS[section.type] as readonly string[]).includes(part)
      ? withOffset(section, part, offset)
      : section,
  );

export const setItemOffset = (site: Site, id: string, itemId: string, offset: Offset) =>
  editSection(site, id, (section) =>
    (MOVABLE_ITEM_TYPES as readonly string[]).includes(section.type) &&
    section.items.some((item) => item.id === itemId)
      ? withOffset(section, itemId, offset)
      : section,
  );

const editItems = (site: Site, id: string, update: (items: readonly Item[]) => readonly object[]) =>
  editSection(site, id, (section) => ({ ...section, items: update(section.items) }));

export const setItem = (
  site: Site,
  id: string,
  itemId: string,
  path: readonly string[],
  value: unknown,
) =>
  editItems(site, id, (items) =>
    items.map((item) => (item.id === itemId ? withValue(item, path, value) : item)),
  );

export const testimonialOf = (section: Section, item: Item) =>
  section.type === 'testimonials' ? section.items.find((entry) => entry.id === item.id) : undefined;

export const isContactField = (item: Item): item is ContactField => 'required' in item;

export const emailTaken = (fields: readonly ContactField[], field: ContactField) =>
  fields.some((other) => other.id !== field.id && other.type === 'email');

export const lastRequired = (fields: readonly ContactField[], field: ContactField) =>
  field.required && fields.every((other) => other.id === field.id || !other.required);

export const requiredHintId = (field: ContactField) => `${field.id}-required`;

export const addItem = (site: Site, id: string, itemId: string) =>
  editSection(site, id, (section) => {
    if (section.items.length >= sectionForm(section.type).maxItems) return section;
    const [first] = createSection(section.type, section.id, site.i18n.main).items;
    const template =
      section.type === 'contact'
        ? newContactField(itemId, site.i18n.main)
        : { ...first, id: itemId };
    return { ...section, items: [...section.items, template] };
  });

export const removeItem = (site: Site, id: string, itemId: string) =>
  editSection(site, id, (section) =>
    withoutOffsets(
      { ...section, items: section.items.filter((item) => item.id !== itemId) },
      (key) => key === itemId,
    ),
  );

export const moveItem = (site: Site, id: string, itemId: string, to: number) =>
  editItems(site, id, (items) => {
    const from = items.findIndex((item) => item.id === itemId);
    const item = items[from];
    if (!item) return items;
    const target = Math.min(Math.max(to, 0), items.length - 1);
    return items.toSpliced(from, 1).toSpliced(target, 0, item);
  });

export function parseAmount(text: string): number | null {
  const match = AMOUNT.exec(text.trim());
  if (!match) return null;
  const minor = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return minor <= LIMITS.priceMinor ? minor : null;
}

export function defaultCurrency(language: string, plans: readonly Plan[]): Currency {
  const used = plans.flatMap((plan) => (plan.price.type === 'amount' ? plan.price.currency : []));
  if (used[0]) return used[0];
  if (language === 'pt-BR') return 'BRL';
  return EURO_LANGUAGES.has(language) ? 'EUR' : 'USD';
}

export const setCurrency = (site: Site, id: string, currency: Currency) =>
  editItems(site, id, (items) =>
    (items as readonly Plan[]).map((plan) =>
      plan.price.type === 'amount' ? { ...plan, price: { ...plan.price, currency } } : plan,
    ),
  );

export const setHighlighted = (site: Site, id: string, planId: string, highlighted: boolean) =>
  editItems(site, id, (items) =>
    (items as readonly Plan[]).map((plan) => {
      if (plan.id === planId) return { ...plan, highlighted };
      return highlighted ? { ...plan, highlighted: false } : plan;
    }),
  );

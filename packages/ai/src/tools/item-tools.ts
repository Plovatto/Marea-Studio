import { idSchema, LIMITS, lineSchema, paragraphSchema, PERIODS, priceSchema } from '@marea/schema';
import { z } from 'zod';
import { definedOnly, defineTool, hasAnyValue, insertionIndex, withSection } from './define.ts';
import type { Section } from './types.ts';

const itemFields = z.strictObject({
  title: lineSchema(1, LIMITS.title).optional(),
  text: paragraphSchema(0, LIMITS.text).optional(),
  author: lineSchema(0, LIMITS.signature).optional(),
  question: lineSchema(1, LIMITS.question).optional(),
  answer: paragraphSchema(1, LIMITS.answer).optional(),
  prize: lineSchema(1, LIMITS.wheelPrize).optional(),
  name: lineSchema(1, LIMITS.planName).optional(),
  price: priceSchema.optional(),
  period: z.enum(PERIODS).optional(),
  features: z.array(lineSchema(1, LIMITS.planFeature)).max(LIMITS.planFeatures).optional(),
  highlighted: z.boolean().optional(),
  buttonText: lineSchema(1, LIMITS.buttonText).optional(),
});

const PLAN_DEFAULTS = {
  price: { type: 'on_request' },
  period: 'month',
  features: [],
  highlighted: false,
};

const itemsOf = (section: Section): readonly { id: string }[] => section.items;

const recordOf = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null ? { ...value } : {};

function itemValues(fields: z.output<typeof itemFields>, previous: Record<string, unknown>) {
  const { buttonText, ...rest } = fields;
  const values = definedOnly(rest);
  if (buttonText === undefined) return values;
  return { ...values, button: { ...recordOf(previous.button), text: buttonText } };
}

export const addItem = defineTool({
  name: 'add_item',
  description:
    'Add an item to a section that has a list (benefits, steps, plans, questions, cards, quotes, prizes or tags). Send the fields of that item type: title and text for benefits, steps and cards; name, price, period, features, highlighted and buttonText for plans; question and answer for questions; text and author for quotes; prize for wheel prizes; text for tags.',
  args: z.strictObject({
    sectionId: idSchema,
    afterItemId: idSchema.optional(),
    item: itemFields,
  }),
  apply: (site, { sectionId, afterItemId, item }, ctx) =>
    withSection(site, sectionId, (section) => {
      const items = itemsOf(section);
      const at = insertionIndex(items, afterItemId);
      if (at === undefined) return undefined;
      const base = section.type === 'pricing' ? PLAN_DEFAULTS : {};
      const created = { ...base, ...itemValues(item, {}), id: ctx.newId() };
      return { ...section, items: items.toSpliced(at, 0, created) };
    }),
});

export const updateItem = defineTool({
  name: 'update_item',
  description:
    'Change fields of one item of a section list. Send only the fields to change. Only one plan can be highlighted and all prices of a section share one currency.',
  args: z.strictObject({
    sectionId: idSchema,
    itemId: idSchema,
    changes: itemFields.refine(hasAnyValue, 'needs at least one field'),
  }),
  apply: (site, { sectionId, itemId, changes }) =>
    withSection(site, sectionId, (section) => {
      const items = itemsOf(section);
      const target = items.find((entry) => entry.id === itemId);
      if (!target) return undefined;
      const updated = { ...target, ...itemValues(changes, recordOf(target)) };
      return { ...section, items: items.map((entry) => (entry === target ? updated : entry)) };
    }),
});

export const removeItem = defineTool({
  name: 'remove_item',
  description: 'Remove one item from a section list. A list cannot go below its minimum size.',
  args: z.strictObject({ sectionId: idSchema, itemId: idSchema }),
  apply: (site, { sectionId, itemId }) =>
    withSection(site, sectionId, (section) => {
      const items = itemsOf(section);
      if (!items.some((entry) => entry.id === itemId)) return undefined;
      return { ...section, items: items.filter((entry) => entry.id !== itemId) };
    }),
});

import { idSchema, itemSchemas, withoutOffsets } from '@marea/schema';
import { z } from 'zod';
import { definedOnly, defineTool, hasAnyValue, insertionIndex, withSection } from './define.ts';
import type { Section, SectionType } from './types.ts';

const { titledItem, quoteItem, wheelPrize, tag, plan, question } = itemSchemas;

const planFields = z.strictObject({
  name: plan.shape.name,
  price: plan.shape.price.optional(),
  period: plan.shape.period.optional(),
  features: plan.shape.features.optional(),
  highlighted: plan.shape.highlighted.optional(),
  buttonText: plan.shape.button.shape.text,
});

export const newItem = z.union([
  titledItem.omit({ id: true }),
  quoteItem.omit({ id: true }),
  question.omit({ id: true }),
  wheelPrize.omit({ id: true }),
  tag.omit({ id: true }),
  planFields,
]);

export const ITEM_FIELDS: ReadonlySet<string> = new Set(
  newItem.options.flatMap((option) => Object.keys(option.shape)),
);

const itemChanges = z
  .union([
    titledItem.omit({ id: true }).partial(),
    quoteItem.omit({ id: true }).partial(),
    question.omit({ id: true }).partial(),
    wheelPrize.omit({ id: true }).partial(),
    tag.omit({ id: true }).partial(),
    planFields.partial(),
  ])
  .refine(hasAnyValue, 'needs at least one field');

const PLAN_DEFAULTS = {
  price: { type: 'on_request' },
  period: 'month',
  features: [],
  highlighted: false,
};

const itemsOf = (section: Section): readonly { id: string }[] => section.items;

const recordOf = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null ? { ...value } : {};

function itemValues(fields: object, previous: Record<string, unknown>) {
  const { buttonText, ...rest } = recordOf(fields);
  const values = definedOnly(rest);
  if (typeof buttonText !== 'string') return values;
  return { ...values, button: { ...recordOf(previous.button), text: buttonText } };
}

export const createItem = (type: SectionType, item: object, id: string) => ({
  ...(type === 'pricing' ? PLAN_DEFAULTS : {}),
  ...itemValues(item, {}),
  id,
});

export const addItem = defineTool({
  name: 'add_item',
  description:
    'Add an item to a section that has a list. Send the fields of that item type: title and text for benefits, steps and cards; question and answer for questions; text and author for quotes; prize for wheel prizes; text for tags; name and buttonText (required) with optional price, period, features and highlighted for plans.',
  args: z.strictObject({
    sectionId: idSchema,
    afterItemId: idSchema.optional(),
    item: newItem,
  }),
  apply: (site, { sectionId, afterItemId, item }, ctx) =>
    withSection(site, sectionId, (section) => {
      const items = itemsOf(section);
      const at = insertionIndex(items, afterItemId);
      if (at === undefined) return undefined;
      const created = createItem(section.type, item, ctx.newId());
      return { ...section, items: items.toSpliced(at, 0, created) };
    }),
});

export const updateItem = defineTool({
  name: 'update_item',
  description:
    'Change fields of one item of a section list. Send only the fields to change, using the field names of that item type. Only one plan can be highlighted and all prices of a section share one currency.',
  args: z.strictObject({
    sectionId: idSchema,
    itemId: idSchema,
    changes: itemChanges,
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
      return withoutOffsets(
        { ...section, items: items.filter((entry) => entry.id !== itemId) },
        (key) => key === itemId,
      );
    }),
});

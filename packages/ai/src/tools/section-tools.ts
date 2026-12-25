import { idSchema, LIMITS, lineSchema, paragraphSchema, sectionSchema } from '@marea/schema';
import { z } from 'zod';
import {
  definedOnly,
  defineTool,
  insertionIndex,
  MISSING,
  REJECTED,
  withSection,
} from './define.ts';
import { createItem, newItem } from './item-tools.ts';

const SECTION_TYPES = sectionSchema.options.map((option) => option.shape.type.value);

const VARIANTS = [
  ...new Set(sectionSchema.options.flatMap((option) => [...option.shape.variant.options])),
];

export const TEXT_FIELDS = [
  'title',
  'subtitle',
  'eyebrow',
  'cta',
  'cta2',
  'placeholder',
  'button',
  'reveal',
  'before',
  'after',
  'endText',
] as const;

const newTexts = z.strictObject(
  Object.fromEntries(
    TEXT_FIELDS.map((field) => [field, paragraphSchema(0, LIMITS.text).optional()]),
  ),
);

export const updateText = defineTool({
  name: 'update_text',
  description:
    'Rewrite one text of a section: title, subtitle, the small line above the title (eyebrow), button texts (cta, cta2 on the hero, button on the call to action), the placeholder of the call to action, the prize of the scratch card (reveal), the before and after labels, or the text shown when a countdown ends (endText). Only fields that the section type has are accepted.',
  args: z.strictObject({
    sectionId: idSchema,
    field: z.enum(TEXT_FIELDS),
    value: paragraphSchema(0, LIMITS.text),
  }),
  apply: (site, { sectionId, field, value }) =>
    withSection(site, sectionId, (section) => ({
      ...section,
      content: { ...section.content, [field]: value },
    })),
});

export const addSection = defineTool({
  name: 'add_section',
  description:
    'Add a new section after another section, or at the end of the page. Send its texts and items, written for this page, in the same call: what is left out keeps a sample text. texts takes the same fields as update_text; each item takes the same fields as add_item.',
  args: z.strictObject({
    type: z.enum(SECTION_TYPES),
    afterSectionId: idSchema.optional(),
    name: lineSchema(1, LIMITS.sectionName).optional(),
    variant: z.enum(VARIANTS).optional(),
    texts: newTexts.optional(),
    items: z.array(newItem).min(1).max(LIMITS.questions).optional(),
  }),
  apply: (site, { type, afterSectionId, name, variant, texts, items }, ctx) => {
    const at = insertionIndex(site.sections, afterSectionId);
    if (at === undefined) return MISSING;
    const defaults = ctx.sectionDefaults(type);
    if (defaults.type !== type) return REJECTED;
    const section = {
      ...defaults,
      ...definedOnly({ name, variant }),
      id: ctx.newId(),
      content: { ...defaults.content, ...definedOnly(texts ?? {}) },
      items:
        type === 'contact' || type === 'newsletter' || type === 'booking'
          ? defaults.items
          : (items?.map((item) => createItem(type, item, ctx.newId())) ?? defaults.items),
    };
    const sections: readonly unknown[] = site.sections;
    return { candidate: { ...site, sections: sections.toSpliced(at, 0, section) } };
  },
});

export const moveSection = defineTool({
  name: 'move_section',
  description: 'Move a section to a new position on the page. Positions start at 0 for the top.',
  args: z.strictObject({
    sectionId: idSchema,
    toIndex: z
      .int()
      .min(0)
      .max(LIMITS.sections - 1),
  }),
  apply: (site, { sectionId, toIndex }) => {
    const from = site.sections.findIndex((section) => section.id === sectionId);
    const section = site.sections[from];
    if (!section) return MISSING;
    if (toIndex >= site.sections.length) return REJECTED;
    return {
      candidate: {
        ...site,
        sections: site.sections.toSpliced(from, 1).toSpliced(toIndex, 0, section),
      },
    };
  },
});

export const setVariant = defineTool({
  name: 'set_variant',
  description:
    'Change how one section is arranged, using one of the variants of its type. The texts and items stay.',
  args: z.strictObject({ sectionId: idSchema, variant: z.enum(VARIANTS) }),
  apply: (site, { sectionId, variant }) =>
    withSection(site, sectionId, (section) => ({ ...section, variant })),
});

export const setSectionHidden = defineTool({
  name: 'set_section_hidden',
  description: 'Hide a section from the published page or show it again.',
  args: z.strictObject({ sectionId: idSchema, hidden: z.boolean() }),
  apply: (site, { sectionId, hidden }) =>
    withSection(site, sectionId, (section) => ({ ...section, hidden })),
});

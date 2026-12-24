import { CONTACT_FIELD_TYPES, type ContactField } from '@marea/schema';
import { z } from 'zod';

const publishedContact = z.object({
  apps: z.object({
    contact_form: z.object({
      enabled: z.boolean(),
      config: z.object({ sectionId: z.string() }),
    }),
  }),
  sections: z.array(
    z.object({
      id: z.string(),
      type: z.string(),
      hidden: z.boolean(),
      hide: z.object({ itens: z.boolean().optional() }),
      items: z.unknown(),
    }),
  ),
});

const field = z.object({
  id: z.string(),
  type: z.enum(CONTACT_FIELD_TYPES),
  required: z.boolean(),
});

const labeled = field.extend({ label: z.string() });

function contactItems(source: unknown, requireEnabled: boolean): unknown {
  const site = publishedContact.safeParse(source);
  if (!site.success) return undefined;
  const { apps, sections } = site.data;
  if (requireEnabled && !apps.contact_form.enabled) return undefined;
  const section = sections.find((entry) => entry.id === apps.contact_form.config.sectionId);
  if (section?.type !== 'contact' || section.hidden || section.hide.itens === true)
    return undefined;
  return section.items;
}

export function publishedContactFields(published: unknown): ContactField[] | undefined {
  const items = z.array(field).min(1).safeParse(contactItems(published, true));
  return items.success ? items.data : undefined;
}

const labelsOf = (source: unknown, requireEnabled: boolean): Readonly<Record<string, string>> => {
  const items = z.array(labeled).safeParse(contactItems(source, requireEnabled));
  return items.success ? Object.fromEntries(items.data.map((item) => [item.id, item.label])) : {};
};

export const publishedContactLabels = (published: unknown) => labelsOf(published, true);

export const draftContactLabels = (draft: unknown) => labelsOf(draft, false);

export const messageIdSchema = z
  .string()
  .transform((value) => value.toLowerCase())
  .pipe(z.uuidv7());

export const contactMessageAction = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('mark'),
    messageId: messageIdSchema,
    status: z.enum(['read', 'handled']),
  }),
  z.strictObject({
    action: z.literal('delete'),
    messageId: messageIdSchema,
    confirm: z.literal(true),
  }),
]);

export const contactMessageFields = z.record(z.string(), z.string());

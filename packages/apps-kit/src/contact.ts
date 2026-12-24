import { CONTACT_FIELD_TYPES, type ContactField } from '@marea/schema';
import { z } from 'zod';
import { publishedHost } from './published-host.ts';

const field = z.object({
  id: z.string(),
  type: z.enum(CONTACT_FIELD_TYPES),
  required: z.boolean(),
});

const labeled = field.extend({ label: z.string() });

const contactItems = (source: unknown, requireEnabled: boolean): unknown =>
  publishedHost(source, 'contact_form', 'contact', requireEnabled)?.items;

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

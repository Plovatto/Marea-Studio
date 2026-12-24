import { CONTACT_FIELD_TYPES, type ContactField } from '@marea/schema';
import { z } from 'zod';

const publishedContact = z.object({
  apps: z.object({
    contact_form: z.object({
      enabled: z.literal(true),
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

export function publishedContactFields(published: unknown): ContactField[] | undefined {
  const site = publishedContact.safeParse(published);
  if (!site.success) return undefined;
  const { apps, sections } = site.data;
  const section = sections.find((entry) => entry.id === apps.contact_form.config.sectionId);
  if (section?.type !== 'contact' || section.hidden || section.hide.itens === true)
    return undefined;
  const items = z.array(field).min(1).safeParse(section.items);
  return items.success ? items.data : undefined;
}

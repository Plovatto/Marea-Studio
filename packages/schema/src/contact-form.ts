import { z } from 'zod';
import { id } from './fields.ts';

export const contactFormConfig = z.strictObject({
  sectionId: id,
  notify: z.boolean(),
});

export type ContactFormConfig = z.infer<typeof contactFormConfig>;

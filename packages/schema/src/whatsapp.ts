import { z } from 'zod';
import { isChatNumber } from './contact-links.ts';
import { line, paragraph } from './fields.ts';
import { LIMITS } from './limits.ts';

export const WHATSAPP_POSITIONS = ['right', 'left'] as const;

const whatsappPhone = z
  .string()
  .refine((value) => value === '' || isChatNumber(value), 'is not digits with a country code');

export const whatsappConfig = z.strictObject({
  phone: whatsappPhone,
  label: line(1, LIMITS.whatsappLabel),
  message: paragraph(0, LIMITS.whatsappMessage),
  position: z.enum(WHATSAPP_POSITIONS),
});

export type WhatsappConfig = z.infer<typeof whatsappConfig>;

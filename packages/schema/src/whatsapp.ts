import { z } from 'zod';
import { line, paragraph } from './fields.ts';
import { LIMITS } from './limits.ts';

export const WHATSAPP_POSITIONS = ['right', 'left'] as const;

const PHONE_DIGITS = new RegExp(
  `^[1-9][0-9]{${String(LIMITS.whatsappPhoneMin - 1)},${String(LIMITS.whatsappPhoneMax - 1)}}$`,
  'u',
);

const whatsappPhone = z
  .string()
  .refine((value) => value === '' || PHONE_DIGITS.test(value), 'is not digits with a country code');

export const whatsappConfig = z.strictObject({
  phone: whatsappPhone,
  label: line(1, LIMITS.whatsappLabel),
  message: paragraph(0, LIMITS.whatsappMessage),
  position: z.enum(WHATSAPP_POSITIONS),
});

export type WhatsappConfig = z.infer<typeof whatsappConfig>;

export const isChatNumber = (digits: string): boolean => PHONE_DIGITS.test(digits);

export const phoneDigits = (typed: string): string => typed.replaceAll(/\D/gu, '');

export const cleanTypedPhone = (typed: string): string =>
  typed
    .replaceAll(/\p{Cf}/gu, '')
    .replaceAll(/\p{Zs}/gu, ' ')
    .replaceAll(/\p{Pd}/gu, '-')
    .trim();

export function whatsappChatLink(typed: string, message = ''): string | undefined {
  const phone = phoneDigits(typed);
  if (!isChatNumber(phone)) return undefined;
  const text = message === '' ? '' : `?text=${encodeURIComponent(message)}`;
  return `https://wa.me/${phone}${text}`;
}

export const whatsappLink = (config: WhatsappConfig): string | undefined =>
  PHONE_DIGITS.test(config.phone) ? whatsappChatLink(config.phone, config.message) : undefined;

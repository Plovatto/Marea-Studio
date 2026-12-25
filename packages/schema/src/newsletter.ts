import { z } from 'zod';
import { contactRequest } from './contact-message.ts';
import { LANGUAGES } from './enums.ts';
import { id } from './fields.ts';
import { LIMITS } from './limits.ts';
import { subscriberEmail } from './subscriber.ts';

export const NEWSLETTER_PATH = '/api/lista/entrar';

export const NEWSLETTER_ERRORS = [
  'request.invalid',
  'captcha.failed',
  'request.rate_limited',
  'request.forbidden',
  'newsletter.unavailable',
  'newsletter.stale',
  'newsletter.full',
  'error.unexpected',
] as const;

export type NewsletterError = (typeof NEWSLETTER_ERRORS)[number];

export const newsletterAnswer = z.union([
  z.object({ ok: z.literal(true) }),
  z.object({ error: z.enum(NEWSLETTER_ERRORS) }),
]);

export const mailingListConfig = z.strictObject({ sectionId: id });

export type MailingListConfig = z.infer<typeof mailingListConfig>;

const VERSION_PATTERN = /^[0-9a-f]{16}$/u;

export const formVersion = z.string().regex(VERSION_PATTERN);

const FNV_OFFSET = 0xcbf29ce484222325n;

const FNV_PRIME = 0x100000001b3n;

const FNV_MASK = 0xffffffffffffffffn;

export function consentVersion(consent: string): string {
  let hash = FNV_OFFSET;
  for (const byte of new TextEncoder().encode(consent.normalize('NFC'))) {
    hash = ((hash ^ BigInt(byte)) * FNV_PRIME) & FNV_MASK;
  }
  return hash.toString(16).padStart(16, '0');
}

export const newsletterEmail = z
  .string()
  .max(LIMITS.newsletterEmailInput)
  .transform((value) => value.trim())
  .pipe(subscriberEmail)
  .transform((value) => value.toLowerCase());

export const newsletterRequest = z.strictObject({
  requestId: contactRequest.shape.requestId,
  form: formVersion,
  lang: z.enum(LANGUAGES),
  email: z.string().max(LIMITS.newsletterEmailInput),
  consent: z.literal(true),
  turnstile: contactRequest.shape.turnstile,
});

import { z } from 'zod';
import { CONTACT_FIELD_TYPES } from './enums.ts';
import { id, line, paragraph } from './fields.ts';
import { LIMITS } from './limits.ts';
import { subscriberEmail } from './subscriber.ts';
import { SUBSCRIBER_LIMITS } from './subscriber-rules.ts';

export const CONTACT_PATH = '/api/contato/enviar';

export const CONTACT_MESSAGE_STATUSES = ['new', 'read', 'handled'] as const;

export const CONTACT_ERRORS = [
  'request.invalid',
  'captcha.failed',
  'request.rate_limited',
  'request.forbidden',
  'contact.unavailable',
  'contact.stale',
  'contact.inbox_full',
  'error.unexpected',
] as const;

export type ContactError = (typeof CONTACT_ERRORS)[number];

export const contactAnswer = z.union([
  z.object({ ok: z.literal(true) }),
  z.object({ error: z.enum(CONTACT_ERRORS) }),
]);

export interface ContactField {
  id: string;
  type: (typeof CONTACT_FIELD_TYPES)[number];
  required: boolean;
}

export type ContactAnswers = Record<string, string>;

const MIN_PHONE_DIGITS = 5;

const MAX_PHONE_DIGITS = 15;

const PHONE_CHARACTERS = /^\+?[\d\s().-]+$/u;

const phoneDigits = (value: string) => value.replaceAll(/\D/gu, '').length;

const isPhone = (value: string) =>
  PHONE_CHARACTERS.test(value) &&
  phoneDigits(value) >= MIN_PHONE_DIGITS &&
  phoneDigits(value) <= MAX_PHONE_DIGITS;

const VALUE_RULES = {
  name: line(1, LIMITS.contactName),
  email: line(3, SUBSCRIBER_LIMITS.email).pipe(subscriberEmail),
  phone: line(LIMITS.contactPhoneMin, LIMITS.contactPhoneMax).refine(isPhone),
  text: line(1, LIMITS.contactText),
  long_text: paragraph(1, LIMITS.contactLongText),
} as const satisfies Record<ContactField['type'], z.ZodType<string>>;

export const contactSignature = (fields: readonly ContactField[]): string =>
  fields.map((field) => `${field.id}:${field.type}:${field.required ? '1' : '0'}`).join('|');

export const contactRequest = z.strictObject({
  requestId: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/),
  form: z.string().min(1).max(LIMITS.contactSignature),
  answers: z
    .record(id, z.string().max(LIMITS.contactLongText * 2))
    .refine((entries) => Object.keys(entries).length <= LIMITS.contactFields),
  turnstile: z.string().min(1).max(2048),
});

const LINE_BREAKS = /\r\n?/gu;

const TAB = '\t';

function cleanValue(field: ContactField, raw: string): string | undefined {
  const breaks = field.type === 'long_text' ? raw.replaceAll(LINE_BREAKS, '\n') : raw;
  const value = breaks.replaceAll(TAB, ' ').trim();
  if (value === '' && !field.required) return '';
  const parsed = VALUE_RULES[field.type].safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

export function invalidAnswers(
  fields: readonly ContactField[],
  answers: Readonly<ContactAnswers>,
): string[] {
  return fields
    .filter((field) => cleanValue(field, answers[field.id] ?? '') === undefined)
    .map((field) => field.id);
}

export function cleanAnswers(
  fields: readonly ContactField[],
  answers: Readonly<ContactAnswers>,
): ContactAnswers | undefined {
  const exact =
    Object.keys(answers).length === fields.length &&
    fields.every((field) => Object.hasOwn(answers, field.id));
  if (!exact) return undefined;
  const clean: ContactAnswers = {};
  for (const field of fields) {
    const value = cleanValue(field, answers[field.id] ?? '');
    if (value === undefined) return undefined;
    clean[field.id] = value;
  }
  return clean;
}

export const contactMessageBytes = (text: string): number => new TextEncoder().encode(text).length;

export const contactAnswersFit = (answers: Readonly<ContactAnswers>): boolean =>
  contactMessageBytes(JSON.stringify(answers)) <= LIMITS.contactMessageBytes;

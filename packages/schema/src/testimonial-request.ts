import { z } from 'zod';
import { contactRequest } from './contact-message.ts';
import { LANGUAGES } from './enums.ts';
import { id, line, paragraph } from './fields.ts';
import { LIMITS } from './limits.ts';

export const TESTIMONIAL_PATH = '/api/depoimento/enviar';

export const TESTIMONIAL_STATUSES = ['pending', 'approved', 'refused'] as const;

export type TestimonialStatus = (typeof TESTIMONIAL_STATUSES)[number];

export const TESTIMONIAL_MOVES = [
  'pending>approved',
  'pending>refused',
  'approved>refused',
] as const satisfies readonly `${TestimonialStatus}>${TestimonialStatus}`[];

export const TESTIMONIAL_ERRORS = [
  'request.invalid',
  'captcha.failed',
  'request.rate_limited',
  'request.forbidden',
  'testimonial.unavailable',
  'testimonial.stale',
  'testimonial.full',
  'error.unexpected',
] as const;

export type TestimonialError = (typeof TESTIMONIAL_ERRORS)[number];

export const testimonialAnswer = z.union([
  z.object({ ok: z.literal(true) }),
  z.object({ error: z.enum(TESTIMONIAL_ERRORS) }),
]);

export const testimonialRequestConfig = z.strictObject({ sectionId: id });

export type TestimonialRequestConfig = z.infer<typeof testimonialRequestConfig>;

const testimonialAuthor = line(1, LIMITS.signature);

const testimonialRole = line(0, LIMITS.signature);

const testimonialText = paragraph(1, LIMITS.text);

export const testimonialFields = z.strictObject({
  author: testimonialAuthor,
  role: testimonialRole,
  text: testimonialText,
});

const VERSION_PATTERN = /^[0-9a-f]{16}$/u;

const RAW_FACTOR = 2;

export const testimonialRequest = z.strictObject({
  requestId: contactRequest.shape.requestId,
  form: z.string().regex(VERSION_PATTERN),
  lang: z.enum(LANGUAGES),
  author: z.string().max(LIMITS.signature * RAW_FACTOR),
  role: z.string().max(LIMITS.signature * RAW_FACTOR),
  text: z.string().max(LIMITS.text * RAW_FACTOR),
  showName: z.boolean(),
  turnstile: contactRequest.shape.turnstile,
});

const ITEM_ID_FROM = 12;

export const testimonialItemId = (submissionId: string): string =>
  submissionId.replaceAll('-', '').slice(ITEM_ID_FROM);

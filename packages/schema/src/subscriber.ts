import { z } from 'zod';

import { SUBSCRIBER_LIMITS, isValidDocument } from './subscriber-rules.ts';

export const subscriberName = z.string().trim().min(1).max(SUBSCRIBER_LIMITS.name);

export const subscriberEmail = z.email().max(SUBSCRIBER_LIMITS.email);

export const subscriberDocument = z.string().refine(isValidDocument);

export const SUBSCRIBE_ERRORS = [
  'request.invalid',
  'captcha.failed',
  'request.rate_limited',
  'request.forbidden',
  'subscribe.unavailable',
  'subscribe.duplicate',
  'subscribe.rejected',
  'asaas.unavailable',
  'error.unexpected',
] as const;

export type SubscribeError = (typeof SUBSCRIBE_ERRORS)[number];

const SUBSCRIBE_STATUSES = ['pending', 'trial'] as const;

export type SubscribeStatus = (typeof SUBSCRIBE_STATUSES)[number];

export const subscribeAnswer = z.union([
  z.object({ ok: z.literal(true), status: z.enum(SUBSCRIBE_STATUSES) }),
  z.object({ error: z.enum(SUBSCRIBE_ERRORS) }),
]);

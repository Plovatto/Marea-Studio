import { z } from 'zod';

export const SUBSCRIBE_PATH = '/api/planos/assinar';

export const SUBSCRIBER_LIMITS = { name: 100, email: 254 } as const;

const CPF_WEIGHTS = [11, 10, 9, 8, 7, 6, 5, 4, 3, 2];

const CNPJ_WEIGHTS = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

const CPF_LENGTH = 11;

export const documentDigits = (text: string): string => text.replace(/\D/gu, '');

function digitFor(base: readonly number[], weights: readonly number[]): number {
  const offset = weights.length - base.length;
  const sum = base.reduce(
    (total, digit, index) => total + digit * (weights[offset + index] ?? 0),
    0,
  );
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

function hasCheckDigits(digits: readonly number[], weights: readonly number[]): boolean {
  const body = digits.slice(0, -2);
  const first = digitFor(body, weights);
  const second = digitFor([...body, first], weights);
  return digits.at(-2) === first && digits.at(-1) === second;
}

export function isValidDocument(value: string): boolean {
  if (!/^(?:\d{11}|\d{14})$/u.test(value) || new Set(value).size === 1) return false;
  const digits = Array.from(value, Number);
  return hasCheckDigits(digits, value.length === CPF_LENGTH ? CPF_WEIGHTS : CNPJ_WEIGHTS);
}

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

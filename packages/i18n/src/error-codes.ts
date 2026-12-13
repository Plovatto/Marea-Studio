export const ERROR_CODES = [
  'email.invalid',
  'captcha.failed',
  'request.rate_limited',
  'code.daily_limit',
  'code.send_failed',
  'code.invalid',
  'code.expired',
  'code.too_many_attempts',
  'google.failed',
  'name.invalid',
  'slug.invalid',
  'slug.reserved',
  'slug.taken',
  'site.limit_reached',
  'site.not_found',
  'draft.conflict',
  'draft.too_large',
  'request.invalid',
  'request.forbidden',
  'error.unexpected',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

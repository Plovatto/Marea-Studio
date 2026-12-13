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
  'request.invalid',
  'request.forbidden',
  'error.unexpected',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

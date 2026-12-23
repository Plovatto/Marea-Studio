export const CHECK_ACTION = 'visitor-check';

export const SIGN_IN_ACTION = 'sign-in';

export const CHECK_ERRORS = ['script', 'failed', 'timeout'] as const;

export const CHECK_MESSAGE = {
  token: 'marea.check',
  reset: 'marea.check.reset',
  error: 'marea.check.error',
  refresh: 'marea.check.refresh',
} as const;

export type CheckError = (typeof CHECK_ERRORS)[number];

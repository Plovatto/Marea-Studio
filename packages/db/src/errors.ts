export type DbErrorCode =
  | 'NOT_FOUND'
  | 'SITE_SUSPENDED'
  | 'CONFLICT'
  | 'FOREIGN_IMAGE'
  | 'LIMIT_REACHED'
  | 'SLUG_TAKEN'
  | 'SLUG_RESERVED'
  | 'SLUG_CHANGE_TOO_SOON'
  | 'SLUG_CHANGE_DAILY_LIMIT'
  | 'ADDRESS_DAILY_LIMIT'
  | 'PUBLISH_TOO_SOON'
  | 'PUBLISH_DAILY_LIMIT'
  | 'UNPUBLISH_TOO_SOON'
  | 'UNPUBLISH_DAILY_LIMIT'
  | 'DELETE_CONFIRMATION_MISMATCH'
  | 'DELETE_DAILY_LIMIT'
  | 'LIVE_SUBSCRIBERS'
  | 'AI_QUOTA_REACHED'
  | 'DOMAIN_SITE_LIMIT'
  | 'DOMAIN_FULL'
  | 'DOMAIN_DAILY_LIMIT';

export class DbError extends Error {
  readonly code: DbErrorCode;
  readonly currentRev: number | undefined;
  readonly availableAt: number | undefined;
  readonly count: number | undefined;

  constructor(
    code: DbErrorCode,
    details: { currentRev?: number; availableAt?: number; count?: number } = {},
  ) {
    super(code);
    this.name = 'DbError';
    this.code = code;
    this.currentRev = details.currentRev;
    this.availableAt = details.availableAt;
    this.count = details.count;
  }
}

export function isTakenSlug(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (
    /UNIQUE constraint failed: (site_slugs|sites)\.slug/.test(error.message) ||
    isTakenSlug(error.cause)
  );
}

export const isMissingSite = (error: unknown): boolean =>
  error instanceof Error &&
  (error.message.includes('FOREIGN KEY constraint failed') || isMissingSite(error.cause));

export const isTakenSlot = (error: unknown): boolean =>
  error instanceof Error &&
  (error.message.includes('UNIQUE constraint failed: booking_slots') || isTakenSlot(error.cause));

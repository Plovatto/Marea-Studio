import { LIMITS } from '../src/limits.ts';
import { siteSchema, type Site } from '../src/site.ts';

export type SiteErrorCode = 'TOO_LARGE' | 'UNSUPPORTED_VERSION' | 'INVALID';

export class SiteError extends Error {
  readonly code: SiteErrorCode;

  constructor(code: SiteErrorCode, cause?: unknown) {
    super(code, { cause });
    this.name = 'SiteError';
    this.code = code;
  }
}

function serialize(input: unknown): string {
  let text: unknown;
  try {
    text = JSON.stringify(input);
  } catch (error) {
    throw new SiteError('INVALID', error);
  }
  if (typeof text !== 'string') throw new SiteError('INVALID');
  return text;
}

export function migrate(input: unknown): Site {
  if (new TextEncoder().encode(serialize(input)).byteLength > LIMITS.siteBytes) {
    throw new SiteError('TOO_LARGE');
  }
  if (typeof input !== 'object' || input === null || !('schemaVersion' in input)) {
    throw new SiteError('UNSUPPORTED_VERSION');
  }
  if (input.schemaVersion !== 1) throw new SiteError('UNSUPPORTED_VERSION');
  const result = siteSchema.safeParse(input);
  if (!result.success) throw new SiteError('INVALID', result.error);
  return result.data;
}

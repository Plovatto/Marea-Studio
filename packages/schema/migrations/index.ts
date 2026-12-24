import { LIMITS } from '../src/limits.ts';
import { isRecord } from '../src/fields.ts';
import { translationBytes } from '../src/size.ts';
import { SITE_VERSION, siteSchema, type Site } from '../src/site.ts';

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

function fitsSize(input: unknown, text: string) {
  if (new TextEncoder().encode(text).byteLength > LIMITS.siteBytes) return false;
  return !isRecord(input) || translationBytes(input) <= LIMITS.translationBytes;
}

type Step = (site: Record<string, unknown>) => Record<string, unknown>;

const STEPS: Readonly<Record<number, Step>> = {
  1: (site) => ({ ...site, schemaVersion: 2 }),
};

export const isKnownVersion = (version: unknown) =>
  version === SITE_VERSION || (typeof version === 'number' && version in STEPS);

function upgraded(input: Record<string, unknown>) {
  let site = input;
  while (site.schemaVersion !== SITE_VERSION) {
    const { schemaVersion } = site;
    const step = typeof schemaVersion === 'number' ? STEPS[schemaVersion] : undefined;
    if (!step) throw new SiteError('UNSUPPORTED_VERSION');
    site = step(site);
  }
  return site;
}

export function migrate(input: unknown): Site {
  if (!fitsSize(input, serialize(input))) throw new SiteError('TOO_LARGE');
  if (!isRecord(input) || !('schemaVersion' in input)) throw new SiteError('UNSUPPORTED_VERSION');
  const result = siteSchema.safeParse(upgraded(input));
  if (!result.success) throw new SiteError('INVALID', result.error);
  return result.data;
}

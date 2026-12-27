import { LIMITS } from '../src/limits.ts';
import { isObjectLike } from '../src/fields.ts';
import { translationBytes } from '../src/size.ts';
import { SITE_VERSION, siteSchema, type Site } from '../src/site.ts';

declare const validated: unique symbol;

export type ValidSite = Site & { readonly [validated]: true };

export type SiteErrorCode = 'TOO_LARGE' | 'UNSUPPORTED_VERSION' | 'NEWER_VERSION' | 'INVALID';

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
  return !isObjectLike(input) || translationBytes(input) <= LIMITS.translationBytes;
}

type Step = (site: Record<string, unknown>) => Record<string, unknown>;

const STEPS: Readonly<Record<number, Step>> = {
  1: (site) => ({ ...site, schemaVersion: 2 }),
  2: (site) => ({ ...site, schemaVersion: 3 }),
  3: (site) => ({ ...site, schemaVersion: 4 }),
  4: (site) => ({ ...site, schemaVersion: 5 }),
  5: (site) => ({ ...site, schemaVersion: 6 }),
};

export const isKnownVersion = (version: unknown) =>
  version === SITE_VERSION || (typeof version === 'number' && version in STEPS);

export const isNewer = (version: unknown) =>
  typeof version === 'number' && Number.isInteger(version) && version > SITE_VERSION;

function upgraded(input: Record<string, unknown>) {
  let site = input;
  while (site.schemaVersion !== SITE_VERSION) {
    const { schemaVersion } = site;
    if (isNewer(schemaVersion)) throw new SiteError('NEWER_VERSION');
    const step = typeof schemaVersion === 'number' ? STEPS[schemaVersion] : undefined;
    if (!step) throw new SiteError('UNSUPPORTED_VERSION');
    site = step(site);
  }
  return site;
}

export function migrate(input: unknown): ValidSite {
  if (!fitsSize(input, serialize(input))) throw new SiteError('TOO_LARGE');
  if (!isObjectLike(input) || !('schemaVersion' in input))
    throw new SiteError('UNSUPPORTED_VERSION');
  const result = siteSchema.safeParse(upgraded(input));
  if (!result.success) throw new SiteError('INVALID', result.error);
  return result.data as ValidSite;
}

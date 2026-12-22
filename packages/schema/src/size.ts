import { LIMITS } from './limits.ts';

const encoder = new TextEncoder();

export const jsonBytes = (value: unknown) => encoder.encode(JSON.stringify(value)).byteLength;

interface Sized {
  translations?: unknown;
}

export const translationBytes = (site: Sized) =>
  site.translations === undefined ? 0 : jsonBytes(site.translations);

export const contentBytes = (site: Sized) => jsonBytes({ ...site, translations: undefined });

export const fitsLimits = (site: Sized) =>
  contentBytes(site) <= LIMITS.siteBytes && translationBytes(site) <= LIMITS.translationBytes;

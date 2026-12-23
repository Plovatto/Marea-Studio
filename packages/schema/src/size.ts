import { LIMITS } from './limits.ts';

const encoder = new TextEncoder();

const TRANSLATION_SIZE = {
  entryOverhead: 90,
  factor: 2,
  wideFactor: 3,
  wideLanguages: ['ja', 'ko', 'zh-Hans'],
} as const;

export const jsonBytes = (value: unknown) => encoder.encode(JSON.stringify(value)).byteLength;

interface Sized {
  translations?: unknown;
}

export const translationBytes = (site: Sized) =>
  site.translations === undefined ? 0 : jsonBytes(site.translations);

export const fitsLimits = (site: Sized) =>
  jsonBytes(site) <= LIMITS.siteBytes && translationBytes(site) <= LIMITS.translationBytes;

export function estimatedEntryBytes(field: { id: string; text: string }, language: string) {
  const wide = TRANSLATION_SIZE.wideLanguages.some((candidate) => candidate === language);
  const factor = wide ? TRANSLATION_SIZE.wideFactor : TRANSLATION_SIZE.factor;
  return field.id.length + field.text.length * factor + TRANSLATION_SIZE.entryOverhead;
}

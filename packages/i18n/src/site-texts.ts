import { DEFAULT_LOCALE, type Locale } from './catalog.ts';
import type { blocks } from './catalogs/blocks.ts';
import type { bookingSend } from './catalogs/booking-send.ts';
import type { contactSend } from './catalogs/contact-send.ts';
import type { newsletterSend } from './catalogs/newsletter-send.ts';
import type { subscribe } from './catalogs/subscribe.ts';
import type { testimonialSend } from './catalogs/testimonial-send.ts';
import { fill, type Params } from './translator.ts';

export const SITE_CATALOG_KEYS = [
  'blocks',
  'bookingSend',
  'contactSend',
  'newsletterSend',
  'subscribe',
  'testimonialSend',
] as const;

export type SiteCatalogKey = (typeof SITE_CATALOG_KEYS)[number];

interface SiteCatalogs {
  blocks: typeof blocks;
  bookingSend: typeof bookingSend;
  contactSend: typeof contactSend;
  newsletterSend: typeof newsletterSend;
  subscribe: typeof subscribe;
  testimonialSend: typeof testimonialSend;
}

type Defaults<K extends SiteCatalogKey> = SiteCatalogs[K]['messages']['pt-BR'];

export type SiteMessages = {
  readonly [K in SiteCatalogKey]: Readonly<Record<keyof Defaults<K>, string>>;
};

const provided = new Map<Locale, SiteMessages>();

export function provideSiteMessages(locale: Locale, messages: SiteMessages) {
  provided.set(locale, messages);
}

export const hasSiteMessages = (locale: Locale) => provided.has(locale);

const isTexts = (value: unknown): value is Record<string, string> =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.values(value).every((text) => typeof text === 'string');

export function parseSiteMessages(json: string): SiteMessages | undefined {
  try {
    const value: unknown = JSON.parse(json);
    if (typeof value !== 'object' || value === null) return undefined;
    const holds = SITE_CATALOG_KEYS.every((key) => isTexts(Reflect.get(value, key)));
    return holds ? (value as SiteMessages) : undefined;
  } catch {
    return undefined;
  }
}

const reported = new Set<string>();

function reportMissing(catalog: string, key: string, locale: Locale) {
  const id = `${locale}:${catalog}.${key}`;
  if (reported.has(id)) return;
  reported.add(id);
  console.warn(`site text missing: ${id}`);
}

export function createSiteTranslator<K extends SiteCatalogKey>(catalog: K) {
  return <Key extends keyof Defaults<K> & string>(
    locale: Locale,
    key: Key,
    ...[params]: Params<Defaults<K>[Key]>
  ): string => {
    const own: Readonly<Record<string, string>> | undefined = provided.get(locale)?.[catalog];
    const fallback: Readonly<Record<string, string>> | undefined =
      provided.get(DEFAULT_LOCALE)?.[catalog];
    const found = own?.[key];
    if (found === undefined) reportMissing(catalog, key, locale);
    return fill(found ?? fallback?.[key] ?? key, params);
  };
}

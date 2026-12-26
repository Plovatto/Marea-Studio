import type { Locale } from './catalog.ts';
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

export function createSiteTranslator<K extends SiteCatalogKey>(catalog: K) {
  return <Key extends keyof Defaults<K> & string>(
    locale: Locale,
    key: Key,
    ...[params]: Params<Defaults<K>[Key]>
  ) => {
    const messages = provided.get(locale)?.[catalog];
    if (messages === undefined) throw new Error(`site texts not provided for ${locale}`);
    return fill(messages[key], params);
  };
}

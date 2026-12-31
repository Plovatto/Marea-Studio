export { DEFAULT_LOCALE, defineCatalog, type Catalog, type Locale } from './catalog.ts';
export * from './interface-catalogs.ts';
export { SECTION_NAME_KEYS } from './section-names.ts';
export { createTranslator, translateError } from './translator.ts';
export { formatDuration, type DurationUnit } from './duration.ts';
export {
  createSiteTranslator,
  hasSiteMessages,
  parseSiteMessages,
  provideSiteMessages,
  SITE_CATALOG_KEYS,
  type SiteCatalogKey,
  type SiteMessages,
} from './site-texts.ts';
export { testimonialFormTextFrom } from './testimonial-form-text-from.ts';
export { ERROR_CODES, type ErrorCode } from './error-codes.ts';
export { LOCALE_NAMES, localeFromHeader, localesFromHeader } from './locale.ts';

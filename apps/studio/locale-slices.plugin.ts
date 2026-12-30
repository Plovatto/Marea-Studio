import { SITE_CATALOG_FILES } from '@marea/i18n/site';
import { LANGUAGES } from '@marea/schema';
import { fileURLToPath } from 'node:url';
import { localeSlices } from './app/i18n/locale-slices.ts';

export const studioLocaleSlices = () =>
  localeSlices({
    catalogsDirectory: fileURLToPath(new URL('../../packages/i18n/src/catalogs', import.meta.url)),
    eagerCatalogs: SITE_CATALOG_FILES,
    locales: LANGUAGES,
  });

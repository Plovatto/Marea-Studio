import {
  collectFields,
  siteSchema,
  sourceHashOf,
  type Language,
  type Site,
  type TranslationStatus,
  type Translations,
} from '@marea/schema';
import { defaultSite } from '../../../sites/default-site.ts';

export const baseSite = defaultSite('Loja', 'pt-BR');

export const sourceFields = () => collectFields(baseSite, []);

export const entryFor = (
  source: string,
  text: string,
  status: TranslationStatus = 'translated',
) => ({
  text,
  sourceHash: sourceHashOf(source),
  status,
});

export const fullEntries = (prefix: string) =>
  Object.fromEntries(
    sourceFields().map((field) => [field.id, entryFor(field.text, `${prefix} ${field.text}`)]),
  );

export const translating = (
  languages: Language[] = ['en'],
  translations?: Translations,
  site: Site = baseSite,
): Site =>
  siteSchema.parse({
    ...site,
    apps: {
      ...site.apps,
      translation: {
        enabled: true,
        config: { languages, switcher: 'top', doNotTranslate: [] },
      },
    },
    ...(translations && { translations }),
  });

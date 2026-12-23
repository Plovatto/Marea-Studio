import { siteSchema, type Entries, type Site } from '../src/index.ts';

export const frenchOf = (base: Site, entries: Entries): Site =>
  siteSchema.parse({
    ...base,
    i18n: { ...base.i18n, enabled: ['pt-BR'], overrides: {} },
    apps: {
      translation: {
        enabled: true,
        config: { languages: ['fr'], switcher: 'top', doNotTranslate: [] },
      },
    },
    translations: { fr: entries },
  });

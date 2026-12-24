import { createTranslator, templates, type Locale } from '@marea/i18n';
import {
  LIMITS,
  presetAnimation,
  SITE_VERSION,
  siteSchema,
  STARTER_THEME,
  starterNav,
  type Site,
} from '@marea/schema';
import { createSection } from '../lib/sections.ts';

const t = createTranslator(templates);

const clip = (value: string, max: number) => Array.from(value).slice(0, max).join('').trim();

export function defaultSite(name: string, locale: Locale): Site {
  const text = (key: Parameters<typeof t>[1]) => t(locale, key);
  return siteSchema.parse({
    schemaVersion: SITE_VERSION,
    meta: { title: name, description: '' },
    theme: STARTER_THEME,
    nav: starterNav(
      clip(name, LIMITS.brand),
      { text: text('seePlans'), targetSectionId: 'pricing0001' },
      [{ text: text('faqName'), targetSectionId: 'faq0000001' }],
    ),
    sections: (
      [
        ['hero', 'hero000001'],
        ['benefits', 'benefits01'],
        ['how_it_works', 'steps00001'],
        ['pricing', 'pricing0001'],
        ['faq', 'faq0000001'],
        ['cta', 'cta0000001'],
      ] as const
    ).map(([type, id]) => {
      const section = createSection(type, id, locale);
      return type === 'hero'
        ? { ...section, animation: presetAnimation(type, 'elegante') }
        : section;
    }),
    apps: {},
    i18n: {
      main: locale,
      enabled: [locale],
      switcher: 'sigla',
      autoDetect: true,
      overrides: {},
    },
    customStyles: { buttons: [], cards: [], backgrounds: [] },
  });
}

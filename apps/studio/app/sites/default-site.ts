import { createTranslator, templates, type Locale } from '@marea/i18n';
import { LIMITS, presetAnimation, siteSchema, type Site } from '@marea/schema';
import { createSection } from '../lib/sections.ts';

const t = createTranslator(templates);

const clip = (value: string, max: number) => Array.from(value).slice(0, max).join('').trim();

export function defaultSite(name: string, locale: Locale): Site {
  const text = (key: Parameters<typeof t>[1]) => t(locale, key);
  return siteSchema.parse({
    schemaVersion: 1,
    meta: { title: name, description: '' },
    theme: {
      pageBg: '#FFFFFF',
      accent: '#0E6E78',
      accent2: '#FF7A3D',
      fontHeading: 'Space Grotesk',
      fontBody: 'Inter',
      headingWeight: 600,
      titleSize: 'm',
      titleCase: 'normal',
      radius: 14,
      button: 'solido',
      card: 'borda',
      buttonSize: 'm',
      buttonUpper: false,
      buttonArrow: true,
      energy: 50,
    },
    nav: {
      brand: clip(name, LIMITS.brand),
      button: { text: text('seePlans'), targetSectionId: 'pricing0001' },
      links: [{ text: text('faqName'), targetSectionId: 'faq0000001' }],
      layout: 'classico',
      style: 'vidro',
      size: 'm',
      linkStyle: 'simples',
      mobile: 'menu',
      showButton: true,
      sticky: true,
      hideOnScroll: false,
      social: [],
      logo: { type: 'icone', icon: 'onda', size: 'm', font: 'titulos' },
      announcement: { on: false, text: '', color: '#0E6E78', closable: true, marquee: false },
    },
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
    customStyles: { buttons: [], cards: [] },
  });
}

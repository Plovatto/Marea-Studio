import { createTranslator, templates, type Locale } from '@marea/i18n';
import { LIMITS, siteSchema, type Site } from '@marea/schema';

const t = createTranslator(templates);

const clip = (value: string, max: number) => Array.from(value).slice(0, max).join('').trim();

export function defaultSite(name: string, locale: Locale): Site {
  const text = (key: Parameters<typeof t>[1]) => t(locale, key);
  const section = (id: string, type: string, variant: string, sectionName: string) => ({
    id,
    type,
    name: sectionName,
    variant,
    hidden: false,
    showOn: 'todos',
    padding: 'm',
    align: 'center',
    divider: 'none',
    hide: {},
    offsets: {},
    partStyles: {},
    background: { type: 'tema' },
    animation: {},
    free: [],
  });
  const titled = (prefix: 'benefit' | 'step') =>
    (['1', '2', '3'] as const).map((index) => ({
      id: `${prefix}${index.padStart(6, '0')}`,
      title: text(`${prefix}${index}Title`),
      text: text(`${prefix}${index}Text`),
    }));
  const plan = (index: '1' | '2') => ({
    id: `plan00000${index}`,
    name: text(`plan${index}Name`),
    price: { type: 'on_request' },
    period: 'month',
    features: [text(`plan${index}Feature1`), text(`plan${index}Feature2`)],
    highlighted: index === '2',
    button: { text: text('planButton') },
  });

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
    sections: [
      {
        ...section('hero000001', 'hero', 'centro', text('heroName')),
        padding: 'l',
        content: {
          title: text('heroTitle'),
          subtitle: text('heroSubtitle'),
          cta: text('heroCta'),
          cta2: text('seePlans'),
        },
        items: [],
      },
      {
        ...section('benefits01', 'benefits', 'cards', text('benefitsName')),
        content: { title: text('benefitsTitle') },
        items: titled('benefit'),
      },
      {
        ...section('steps00001', 'how_it_works', 'linha', text('stepsName')),
        content: { title: text('stepsName') },
        items: titled('step'),
      },
      {
        ...section('pricing0001', 'pricing', 'cards', text('plansName')),
        content: { title: text('plansName') },
        items: [plan('1'), plan('2')],
      },
      {
        ...section('faq0000001', 'faq', 'padrao', text('faqName')),
        align: 'left',
        content: { title: text('faqTitle') },
        items: (['1', '2'] as const).map((index) => ({
          id: `ques00000${index}`,
          question: text(`question${index}`),
          answer: text(`answer${index}`),
        })),
      },
      {
        ...section('cta0000001', 'cta', 'padrao', text('ctaName')),
        padding: 'l',
        content: {
          title: text('ctaTitle'),
          subtitle: text('ctaSubtitle'),
          button: text('seePlans'),
        },
        items: [],
      },
    ],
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

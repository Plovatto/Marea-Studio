import { createTranslator, templates, type Locale } from '@marea/i18n';
import { presetAnimation, sectionSchema, type Site } from '@marea/schema';

export type Section = Site['sections'][number];
export type SectionType = Section['type'];

export const SECTION_TYPES = [
  'hero',
  'benefits',
  'how_it_works',
  'pricing',
  'faq',
  'cta',
] as const satisfies readonly SectionType[];

export const SECTION_NAME_KEYS = {
  hero: 'heroName',
  benefits: 'benefitsName',
  how_it_works: 'stepsName',
  pricing: 'plansName',
  faq: 'faqName',
  cta: 'ctaName',
} as const satisfies Record<SectionType, string>;

const t = createTranslator(templates);

export function createSection(type: SectionType, id: string, locale: Locale): Section {
  const text = (key: Parameters<typeof t>[1]) => t(locale, key);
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
  const templatesByType = {
    hero: {
      variant: 'centro',
      padding: 'l',
      content: {
        title: text('heroTitle'),
        subtitle: text('heroSubtitle'),
        cta: text('heroCta'),
        cta2: text('seePlans'),
      },
      items: [],
    },
    benefits: {
      variant: 'cards',
      content: { title: text('benefitsTitle') },
      items: titled('benefit'),
    },
    how_it_works: {
      variant: 'linha',
      content: { title: text('stepsName') },
      items: titled('step'),
    },
    pricing: {
      variant: 'cards',
      content: { title: text('plansName') },
      items: [plan('1'), plan('2')],
    },
    faq: {
      variant: 'padrao',
      align: 'left',
      content: { title: text('faqTitle') },
      items: (['1', '2'] as const).map((index) => ({
        id: `ques00000${index}`,
        question: text(`question${index}`),
        answer: text(`answer${index}`),
      })),
    },
    cta: {
      variant: 'padrao',
      padding: 'l',
      content: { title: text('ctaTitle'), subtitle: text('ctaSubtitle'), button: text('seePlans') },
      items: [],
    },
  };

  return sectionSchema.parse({
    id,
    type,
    name: text(SECTION_NAME_KEYS[type]),
    hidden: false,
    showOn: 'todos',
    padding: 'm',
    align: 'center',
    divider: 'none',
    hide: {},
    offsets: {},
    partStyles: {},
    background: { type: 'tema' },
    animation: presetAnimation(type, 'padrao'),
    free: [],
    ...templatesByType[type],
  });
}

import { createTranslator, SECTION_NAME_KEYS, templates, type Locale } from '@marea/i18n';
import { HOUR_MS, presetAnimation, sectionSchema, type Site } from '@marea/schema';

export type Section = Site['sections'][number];

export const newSectionId = () => crypto.randomUUID().replaceAll('-', '').slice(0, 16);
export type SectionType = Section['type'];

export const SECTION_TYPES = [
  'hero',
  'benefits',
  'how_it_works',
  'pricing',
  'faq',
  'testimonials',
  'map',
  'contact',
  'newsletter',
  'booking',
  'cta',
  'tilt_cards',
  'card_stack',
  'card_fan',
  'carousel',
  'scratch_card',
  'prize_wheel',
  'gravity_tags',
  'before_after',
  'countdown',
] as const satisfies readonly SectionType[];

const t = createTranslator(templates);

type TemplateKey = Parameters<typeof t>[1];

const COUNTDOWN_DAYS = 7;

export const countdownTarget = (now: number) =>
  new Date(Math.ceil(now / HOUR_MS) * HOUR_MS + COUNTDOWN_DAYS * 24 * HOUR_MS).toISOString();

export const newContactField = (id: string, locale: Locale) => ({
  id,
  label: t(locale, 'contactFieldNew'),
  type: 'text',
  required: false,
});

type Text = (key: TemplateKey) => string;

const interactiveTemplates = (text: Text, now: number) => {
  const card = (id: string, title: TemplateKey, body: TemplateKey) => ({
    id,
    title: text(title),
    text: text(body),
  });
  return {
    tilt_cards: {
      variant: 'padrao',
      content: { title: text('tiltTitle') },
      items: [
        card('tilt000001', 'tilt1Title', 'tilt1Text'),
        card('tilt000002', 'tilt2Title', 'tilt2Text'),
        card('tilt000003', 'tilt3Title', 'tilt3Text'),
      ],
    },
    card_stack: {
      variant: 'padrao',
      content: { title: text('stackTitle') },
      items: (['1', '2', '3', '4'] as const).map((index) => ({
        id: `stack0000${index}`,
        text: text(`stack${index}Text`),
        author: text('stackAuthor'),
      })),
    },
    card_fan: {
      variant: 'padrao',
      content: { title: text('fanTitle') },
      items: [
        card('fan0000001', 'fan1Title', 'fan1Text'),
        card('fan0000002', 'fan2Title', 'fan2Text'),
        card('fan0000003', 'fan3Title', 'fan3Text'),
        card('fan0000004', 'fan4Title', 'fan4Text'),
      ],
    },
    carousel: {
      variant: 'padrao',
      content: { title: text('carouselTitle') },
      items: [
        card('carousel01', 'carousel1Title', 'carousel1Text'),
        card('carousel02', 'carousel2Title', 'carousel2Text'),
        card('carousel03', 'carousel3Title', 'carousel3Text'),
        card('carousel04', 'carousel4Title', 'carousel4Text'),
        card('carousel05', 'carousel5Title', 'carousel5Text'),
      ],
    },
    scratch_card: {
      variant: 'padrao',
      content: {
        title: text('scratchTitle'),
        subtitle: text('scratchSubtitle'),
        reveal: text('scratchPrize'),
      },
      items: [],
    },
    prize_wheel: {
      variant: 'padrao',
      content: { title: text('wheelTitle'), subtitle: text('wheelSubtitle') },
      items: (['1', '2', '3', '4', '5', '6'] as const).map((index) => ({
        id: `wheel0000${index}`,
        prize: text(`wheel${index}`),
      })),
    },
    gravity_tags: {
      variant: 'padrao',
      content: { title: text('tagsTitle') },
      items: (['1', '2', '3', '4', '5', '6', '7', '8'] as const).map((index) => ({
        id: `tag000000${index}`,
        text: text(`tag${index}`),
      })),
    },
    before_after: {
      variant: 'padrao',
      content: {
        title: text('compareTitle'),
        before: text('compareBefore'),
        after: text('compareAfter'),
        position: 50,
      },
      items: [],
    },
    countdown: {
      variant: 'padrao',
      content: {
        title: text('countdownTitle'),
        target: countdownTarget(now),
        ended: 'zeros',
        endText: text('countdownEnd'),
      },
      items: [],
    },
  };
};

export function createSection(
  type: SectionType,
  id: string,
  locale: Locale,
  now = Date.now(),
): Section {
  const text: Text = (key) => t(locale, key);
  const titled = (prefix: 'benefit' | 'step') =>
    (['1', '2', '3'] as const).map((index) => ({
      id: `${prefix}${index.padStart(6, '0')}`,
      title: text(`${prefix}${index}Title`),
      text: text(`${prefix}${index}Text`),
    }));
  const contactField = (
    index: string,
    label: TemplateKey,
    type: 'name' | 'email' | 'long_text',
    required: boolean,
  ) => ({ id: `field00000${index}`, label: text(label), type, required });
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
    testimonials: {
      variant: 'cards',
      content: { title: text('testimonialsTitle') },
      items: (['1', '2', '3'] as const).map((index) => ({
        id: `testimon0${index}`,
        text: text(`testimonial${index}Text`),
        author: text('testimonialAuthor'),
        role: text('testimonialRole'),
      })),
    },
    map: {
      variant: 'padrao',
      content: { title: text('locationTitle') },
      items: [],
    },
    contact: {
      variant: 'padrao',
      content: { title: text('contactTitle'), button: text('contactButton') },
      items: [
        contactField('1', 'contactFieldName', 'name', true),
        contactField('2', 'contactFieldEmail', 'email', true),
        contactField('3', 'contactFieldMessage', 'long_text', false),
      ],
    },
    newsletter: {
      variant: 'padrao',
      content: {
        title: text('newsletterTitle'),
        button: text('newsletterButton'),
        consent: text('newsletterConsent'),
      },
      items: [],
    },
    booking: {
      variant: 'padrao',
      content: { title: text('bookingTitle'), button: text('bookingButton') },
      items: [],
    },
    cta: {
      variant: 'padrao',
      padding: 'l',
      content: { title: text('ctaTitle'), subtitle: text('ctaSubtitle'), button: text('seePlans') },
      items: [],
    },
    ...interactiveTemplates(text, now),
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

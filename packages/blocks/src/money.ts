import type { Site } from '@marea/schema';
import { blocks, createTranslator, type Locale } from '@marea/i18n';

type Plan = Extract<Site['sections'][number], { type: 'pricing' }>['items'][number];

const translate = createTranslator(blocks);

const PERIOD_KEYS = { month: 'pricing.perMonth', year: 'pricing.perYear' } as const;

export function priceLabel({ price, period }: Plan, lang: Locale) {
  if (price.type === 'on_request') {
    return { amount: translate(lang, 'pricing.onRequest'), per: undefined };
  }
  const amount = new Intl.NumberFormat(lang, {
    style: 'currency',
    currency: price.currency,
    trailingZeroDisplay: 'stripIfInteger',
  }).format(price.amount_minor / 100);
  return { amount, per: period === 'once' ? undefined : translate(lang, PERIOD_KEYS[period]) };
}

export const mostPopular = (lang: Locale) => translate(lang, 'pricing.mostPopular');

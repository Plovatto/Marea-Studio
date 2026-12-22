import type { Site } from '@marea/schema';
import type { Locale } from '@marea/i18n';
import { translate } from './labels.ts';

type Plan = Extract<Site['sections'][number], { type: 'pricing' }>['items'][number];

const PERIOD_KEYS = { month: 'pricing.perMonth', year: 'pricing.perYear' } as const;

export const formatMinor = (amountMinor: number, currency: string, lang: Locale) =>
  new Intl.NumberFormat(lang, {
    style: 'currency',
    currency,
    trailingZeroDisplay: 'stripIfInteger',
  }).format(amountMinor / 100);

export function priceLabel({ price, period }: Plan, lang: Locale) {
  if (price.type === 'on_request') {
    return { amount: translate(lang, 'pricing.onRequest'), per: undefined };
  }
  const amount = formatMinor(price.amount_minor, price.currency, lang);
  return { amount, per: period === 'once' ? undefined : translate(lang, PERIOD_KEYS[period]) };
}

export const mostPopular = (lang: Locale) => translate(lang, 'pricing.mostPopular');

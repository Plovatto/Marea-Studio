import {
  PLURAL_CATEGORIES,
  type Locale,
  type PluralCategory,
  type PluralMessage,
} from './catalog.ts';

const rulesByLocale = new Map<string, Intl.PluralRules>();

function rulesOf(locale: Locale) {
  const known = rulesByLocale.get(locale);
  if (known) return known;
  const created = new Intl.PluralRules(locale);
  rulesByLocale.set(locale, created);
  return created;
}

const SAMPLED_COUNTS = 1000;

export const requiredCategories = (locale: Locale): PluralCategory[] => {
  const rules = rulesOf(locale);
  const used = new Set<string>(['other']);
  for (let count = 0; count <= SAMPLED_COUNTS; count += 1) used.add(rules.select(count));
  return PLURAL_CATEGORIES.filter((category) => used.has(category));
};

export function pluralText(message: PluralMessage, locale: Locale, count: number) {
  const category = rulesOf(locale).select(count);
  return message[category] ?? message.other;
}

export const isPluralMessage = (message: unknown): message is PluralMessage =>
  typeof message === 'object' && message !== null && 'by' in message;

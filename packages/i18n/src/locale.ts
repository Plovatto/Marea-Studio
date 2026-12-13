import { DEFAULT_LOCALE, type Locale } from './catalog.ts';

const BY_LANGUAGE: Readonly<Record<string, Locale>> = {
  pt: 'pt-BR',
  en: 'en',
  es: 'es',
  fr: 'fr',
  de: 'de',
  it: 'it',
};

export function localeFromHeader(header: string | null): Locale {
  const preferred = (header ?? '')
    .split(',')
    .map((entry) => {
      const [tag = '', quality] = entry.trim().split(';q=');
      return {
        locale: BY_LANGUAGE[tag.slice(0, 2).toLowerCase()],
        weight: Number(quality ?? 1),
      };
    })
    .filter((entry) => entry.locale && entry.weight > 0)
    .sort((a, b) => b.weight - a.weight);
  return preferred[0]?.locale ?? DEFAULT_LOCALE;
}

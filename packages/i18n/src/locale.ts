import type { Locale } from './catalog.ts';

export const LOCALE_NAMES: Readonly<Record<Locale, string>> = {
  'pt-BR': 'Português (Brasil)',
  en: 'English',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  it: 'Italiano',
  nl: 'Nederlands',
  pl: 'Polski',
  tr: 'Türkçe',
  ja: '日本語',
  ko: '한국어',
  'zh-Hans': '简体中文',
};

const BY_LANGUAGE: Readonly<Record<string, Locale>> = {
  pt: 'pt-BR',
  en: 'en',
  es: 'es',
  fr: 'fr',
  de: 'de',
  it: 'it',
  nl: 'nl',
  pl: 'pl',
  tr: 'tr',
  ja: 'ja',
  ko: 'ko',
  zh: 'zh-Hans',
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
  return preferred[0]?.locale ?? 'en';
}

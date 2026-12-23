import { LANGUAGES } from './enums.ts';
import type { Language } from './translation-merge.ts';

export interface SwitcherView {
  position: 'top' | 'footer';
  label: string;
  current: Language;
  items: readonly { language: Language; name: string; href: string }[];
}

export const LANGUAGE_COOKIE = '__Host-lang';

export const LANGUAGE_COOKIE_SECONDS = 31_536_000;

export const isLanguage = (value: unknown): value is Language =>
  LANGUAGES.some((language) => language === value);

export const languageSegment = (language: Language) => language.toLowerCase();

const BY_SEGMENT = new Map(LANGUAGES.map((language) => [languageSegment(language), language]));

export const languageOfSegment = (segment: string): Language | undefined => BY_SEGMENT.get(segment);

export const languagePath = (language: Language) => `/${languageSegment(language)}/`;

export const languageCookie = (language: Language) =>
  `${LANGUAGE_COOKIE}=${language}; Path=/; Max-Age=${String(LANGUAGE_COOKIE_SECONDS)}; SameSite=Lax; Secure`;

export function languageOfCookie(header: string | null): Language | undefined {
  for (const part of (header ?? '').split(';')) {
    const [name, value] = part.trim().split('=');
    if (name === LANGUAGE_COOKIE) return LANGUAGES.find((language) => language === value);
  }
  return undefined;
}

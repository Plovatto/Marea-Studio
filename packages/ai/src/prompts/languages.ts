import type { Language } from '@marea/schema';

interface LanguageStyle {
  name: string;
  register: string;
}

const LANGUAGE_STYLES: Record<Language, LanguageStyle> = {
  'pt-BR': { name: 'Brazilian Portuguese', register: 'address the reader as "você"' },
  en: { name: 'English', register: 'address the reader as "you", plain and friendly' },
  es: { name: 'Spanish', register: 'address the reader as "tú", in neutral international Spanish' },
  fr: { name: 'French', register: 'address the reader as "vous"' },
  de: { name: 'German', register: 'address the reader as "Sie"' },
  it: { name: 'Italian', register: 'address the reader as "tu"' },
  nl: { name: 'Dutch', register: 'address the reader as "je"' },
  pl: {
    name: 'Polish',
    register: 'address the reader in the second person singular, with wording that fits any gender',
  },
  tr: { name: 'Turkish', register: 'address the reader as "siz"' },
  ja: { name: 'Japanese', register: 'use the polite です・ます style' },
  ko: { name: 'Korean', register: 'use the polite 합니다 style' },
  'zh-Hans': { name: 'Simplified Chinese', register: 'address the reader as "您"' },
};

export const languageName = (language: Language) => LANGUAGE_STYLES[language].name;

export const registerOf = (language: Language) => LANGUAGE_STYLES[language].register;

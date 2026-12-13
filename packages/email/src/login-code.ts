import { createTranslator, emails, type Locale } from '@marea/i18n';

const t = createTranslator(emails);

export function loginCodeEmail(locale: Locale, code: string) {
  return {
    subject: t(locale, 'loginCodeSubject'),
    text: t(locale, 'loginCodeText', { code }),
  };
}

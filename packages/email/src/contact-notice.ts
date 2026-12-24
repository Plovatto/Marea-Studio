import { createTranslator, emails, type Locale } from '@marea/i18n';

const t = createTranslator(emails);

export function contactNoticeEmail(
  locale: Locale,
  input: { site: string; count: number; url: string },
) {
  const params = { site: input.site, count: input.count, url: input.url };
  return {
    subject: t(locale, 'noticeSubject', params),
    text: t(locale, 'noticeText', params),
  };
}

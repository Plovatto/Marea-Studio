import { LANGUAGES, NEWSLETTER_ERRORS } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '../src';
import { contactSend, errors, newsletterSend } from '../src/catalogs';

const messagesOf = (
  catalog: { messages: Partial<Record<string, Record<string, string>>> },
  locale: string,
) => catalog.messages[locale] ?? {};

describe('mailing list messages', () => {
  it.each(NEWSLETTER_ERRORS)('treats %s as a known error code', (code) => {
    expect(ERROR_CODES).toContain(code);
  });

  describe.each(LANGUAGES)('in %s', (locale) => {
    it('says each answer of the endpoint with the words of the error catalog', () => {
      const own = messagesOf(newsletterSend, locale);
      const shared = messagesOf(contactSend, locale);
      const known = messagesOf(errors, locale);

      for (const code of NEWSLETTER_ERRORS) {
        expect(own[code] ?? shared[code]).toBe(known[code]);
        expect(own[code] ?? shared[code]).toBeTruthy();
      }
    });

    it('has a message for each state of the page', () => {
      const own = messagesOf(newsletterSend, locale);

      for (const key of [
        'emailLabel',
        'invalidEmail',
        'consentMissing',
        'sentTitle',
        'sent',
        'another',
      ]) {
        expect(Reflect.get(own, key)).toBeTruthy();
      }
    });
  });
});

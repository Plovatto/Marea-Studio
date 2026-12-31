import { LANGUAGES, NEWSLETTER_ERRORS } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { contactSend, errors, newsletterSend } from '../src/catalogs';
import { knownErrorCodes, messagesOf } from './messages-kit.ts';

describe('mailing list messages', () => {
  knownErrorCodes(NEWSLETTER_ERRORS);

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

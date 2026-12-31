import { CONTACT_ERRORS, LANGUAGES } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { contactSend, errors } from '../src/catalogs';
import { knownErrorCodes, messagesOf } from './messages-kit.ts';

describe('contact form messages', () => {
  knownErrorCodes(CONTACT_ERRORS);

  describe.each(LANGUAGES)('in %s', (locale) => {
    it('says each answer of the endpoint with the words of the error catalog', () => {
      const own = messagesOf(contactSend, locale);
      const shared = messagesOf(errors, locale);

      expect(CONTACT_ERRORS.map((code) => own[code])).toEqual(
        CONTACT_ERRORS.map((code) => shared[code]),
      );
    });

    it('has a message for each state of the page', () => {
      const own = messagesOf(contactSend, locale);

      for (const key of [
        'sentTitle',
        'sent',
        'another',
        'invalidField',
        'tooLong',
        'network',
        'timeout',
      ]) {
        expect(Reflect.get(own, key)).toBeTruthy();
      }
    });
  });
});

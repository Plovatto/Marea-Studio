import { CONTACT_ERRORS, LANGUAGES } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '../src';
import { contactSend, errors } from '../src/catalogs';

const messagesOf = (
  catalog: { messages: Partial<Record<string, Record<string, string>>> },
  locale: string,
) => catalog.messages[locale] ?? {};

describe('contact form messages', () => {
  it.each(CONTACT_ERRORS)('treats %s as a known error code', (code) => {
    expect(ERROR_CODES).toContain(code);
  });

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

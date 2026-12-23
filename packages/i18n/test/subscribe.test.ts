import { LANGUAGES, SUBSCRIBE_ERRORS } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '../src';
import { errors, subscribe } from '../src/catalogs';

const messagesOf = (
  catalog: { messages: Partial<Record<string, Record<string, string>>> },
  locale: string,
) => catalog.messages[locale] ?? {};

describe('subscribe dialog messages', () => {
  it.each(SUBSCRIBE_ERRORS)('treats %s as a known error code', (code) => {
    expect(ERROR_CODES).toContain(code);
  });

  describe.each(LANGUAGES)('in %s', (locale) => {
    it('says each answer of the endpoint with the words of the error catalog', () => {
      const own = messagesOf(subscribe, locale);
      const shared = messagesOf(errors, locale);

      expect(SUBSCRIBE_ERRORS.map((code) => own[code])).toEqual(
        SUBSCRIBE_ERRORS.map((code) => shared[code]),
      );
    });

    it('has a message for a network failure and for anything else', () => {
      const own = messagesOf(subscribe, locale);

      expect(Reflect.get(own, 'network')).toBeTruthy();
      expect(Reflect.get(own, 'unexpected')).toBeTruthy();
    });
  });
});

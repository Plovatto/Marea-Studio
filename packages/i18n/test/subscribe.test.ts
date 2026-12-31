import { LANGUAGES, SUBSCRIBE_ERRORS } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { errors, subscribe } from '../src/catalogs';
import { knownErrorCodes, messagesOf } from './messages-kit.ts';

describe('subscribe dialog messages', () => {
  knownErrorCodes(SUBSCRIBE_ERRORS);

  describe.each(LANGUAGES)('in %s', (locale) => {
    it('says each answer of the endpoint with the words of the error catalog', () => {
      const own = messagesOf(subscribe, locale);
      const shared = messagesOf(errors, locale);

      expect(SUBSCRIBE_ERRORS.map((code) => own[code])).toEqual(
        SUBSCRIBE_ERRORS.map((code) => shared[code]),
      );
    });

    it('has a message for a network failure and for a timeout', () => {
      const own = messagesOf(subscribe, locale);

      expect(Reflect.get(own, 'network')).toBeTruthy();
      expect(Reflect.get(own, 'timeout')).toBeTruthy();
    });
  });
});

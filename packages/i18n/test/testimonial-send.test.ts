import { LANGUAGES, LIMITS, TESTIMONIAL_ERRORS } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '../src';
import { testimonialFormText } from '../src/site';
import { errors, testimonialSend } from '../src/catalogs';

const wordsOf = (
  catalog: { messages: Partial<Record<string, Record<string, string>>> },
  lang: string,
) => catalog.messages[lang] ?? {};

describe('testimonial form messages', () => {
  it.each(TESTIMONIAL_ERRORS)('treats %s as a known error code', (code) => {
    expect(ERROR_CODES).toContain(code);
  });

  describe.each(LANGUAGES)('in %s', (lang) => {
    it('says its own error codes with the words of the error catalog', () => {
      const own = wordsOf(testimonialSend, lang);
      const known = wordsOf(errors, lang);

      for (const code of ['testimonial.unavailable', 'testimonial.stale', 'testimonial.full']) {
        expect(own[code]).toBe(known[code]);
        expect(own[code]).toBeTruthy();
      }
    });

    it('asks the permission question and keeps the two choices apart', () => {
      const own = wordsOf(testimonialSend, lang);

      expect(own.permissionLegend).toBeTruthy();
      expect(own.showName).not.toBe(own.hideName);
    });
  });

  it('has a different permission question in every language', () => {
    const questions = LANGUAGES.map((lang) => wordsOf(testimonialSend, lang).permissionLegend);

    expect(new Set(questions).size).toBe(LANGUAGES.length);
  });

  it.each(LANGUAGES)(
    'keeps the question and both choices of %s within the stored limit',
    (lang) => {
      const own = wordsOf(testimonialSend, lang);
      const text = testimonialFormText(lang);

      expect(text).toBe([own.permissionLegend, own.showName, own.hideName].join('\n'));
      expect(text.length).toBeLessThanOrEqual(LIMITS.newsletterConsent);
    },
  );
});

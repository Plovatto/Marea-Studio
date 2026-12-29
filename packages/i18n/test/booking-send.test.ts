import { BOOKING_ERRORS, LANGUAGES } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '../src';
import { bookingSend, contactSend, errors } from '../src/catalogs';

type Words = Partial<Record<string, Record<string, string>>>;

const wordsOf = (catalog: { messages: Words }, locale: string, key: string) =>
  catalog.messages[locale]?.[key];

const STATES = [
  'serviceLabel',
  'dayLabel',
  'dayChoose',
  'timesLabel',
  'timesLoading',
  'timesNone',
  'timesFailed',
  'timesCount',
  'retry',
  'daysNone',
  'zoneNote',
  'nameLabel',
  'phoneLabel',
  'countryLabel',
  'phoneHint',
  'emailLabel',
  'contactHint',
  'nameMissing',
  'contactMissing',
  'contactInvalid',
  'dayMissing',
  'timeMissing',
  'confirmedTitle',
  'confirmedText',
  'pendingTitle',
  'pendingText',
  'another',
];

const PLACEHOLDERS: Record<string, readonly string[]> = {
  confirmedText: ['{service}', '{when}'],
  pendingText: ['{service}', '{when}', '{duration}'],
  zoneNote: ['{zone}'],
  timesCount: ['{count}'],
};

describe('booking page messages', () => {
  it.each(BOOKING_ERRORS)('treats %s as a known error code', (code) => {
    expect(ERROR_CODES).toContain(code);
  });

  it.each(BOOKING_ERRORS)(
    'says %s in every language with the words of the error catalog',
    (code) => {
      for (const locale of LANGUAGES) {
        const words = wordsOf(bookingSend, locale, code) ?? wordsOf(contactSend, locale, code);

        expect(words).toBeTruthy();
        expect(words).toBe(wordsOf(errors, locale, code));
      }
    },
  );

  it.each(STATES)('has the text %s in every language', (key) => {
    for (const locale of LANGUAGES) {
      expect(wordsOf(bookingSend, locale, key)).toBeTruthy();
    }
  });

  it.each(Object.entries(PLACEHOLDERS))(
    'keeps the placeholders of %s in every language',
    (key, names) => {
      for (const locale of LANGUAGES) {
        for (const name of names) expect(wordsOf(bookingSend, locale, key)).toContain(name);
      }
    },
  );
});

import { describe, expect, it } from 'vitest';
import {
  BOOKING_TIME_ZONES,
  canonicalPhone,
  guestChatLink,
  LIMITS,
  PHONE_COUNTRY_IDS,
  PHONE_DIAL,
  phoneCountryOfZone,
  type PhoneCountry,
} from '../src/index.ts';

describe('the countries of the phone field', () => {
  it('lists each country once, with a dial code of digits and no leading zero', () => {
    expect(new Set(PHONE_COUNTRY_IDS).size).toBe(PHONE_COUNTRY_IDS.length);
    expect(new Set(Object.keys(PHONE_DIAL))).toEqual(new Set(PHONE_COUNTRY_IDS));
    for (const country of PHONE_COUNTRY_IDS) {
      expect(country).toMatch(/^[A-Z]{2}$/u);
      expect(PHONE_DIAL[country].dial).toMatch(/^[1-9]\d{0,2}$/u);
    }
  });

  it('has a country for every time zone of the agenda, from the list', () => {
    for (const zone of BOOKING_TIME_ZONES) {
      expect(PHONE_COUNTRY_IDS).toContain(phoneCountryOfZone(zone));
    }
  });

  it.each([
    ['America/Sao_Paulo', 'BR'],
    ['America/Noronha', 'BR'],
    ['America/Lima', 'PE'],
    ['Europe/Lisbon', 'PT'],
    ['Atlantic/Azores', 'PT'],
    ['Europe/Berlin', 'DE'],
    ['Asia/Tokyo', 'JP'],
    ['America/Toronto', 'CA'],
    ['UTC', 'BR'],
  ] as const)('starts a %s agenda on %s', (zone, country) => {
    expect(phoneCountryOfZone(zone)).toBe(country);
  });
});

describe('the canonical phone', () => {
  it.each([
    ['BR', '(11) 98888-7777'],
    ['BR', '11 98888-7777'],
    ['BR', '011 98888-7777'],
    ['BR', '55 11 98888-7777'],
    ['BR', '+55 11 98888-7777'],
    ['BR', '+55 (11) 98888-7777'],
    ['BR', '0055 11 98888-7777'],
    ['BR', '  +5511988887777  '],
    ['PT', '+55 11 98888-7777'],
    ['US', '0055 11 98888-7777'],
  ] as const)('writes %s %s as one form', (country, typed) => {
    expect(canonicalPhone(country, typed)).toBe('+5511988887777');
  });

  it('writes a number typed with the country of the field and one typed with a plus the same', () => {
    expect(canonicalPhone('PT', '912 345 678')).toBe('+351912345678');
    expect(canonicalPhone('PT', '351 912 345 678')).toBe('+351912345678');
    expect(canonicalPhone('PT', '+351 912 345 678')).toBe('+351912345678');
    expect(canonicalPhone('PT', '00351 912 345 678')).toBe('+351912345678');
    expect(canonicalPhone('GB', '07911 123456')).toBe('+447911123456');
    expect(canonicalPhone('GB', '+44 7911 123456')).toBe('+447911123456');
    expect(canonicalPhone('US', '(415) 555-0132')).toBe('+14155550132');
    expect(canonicalPhone('US', '1 415 555 0132')).toBe('+14155550132');
    expect(canonicalPhone('CA', '+1 415 555 0132')).toBe('+14155550132');
    expect(canonicalPhone('JP', '090-1234-5678')).toBe('+819012345678');
  });

  it('keeps a local number whose first digits look like the country code', () => {
    expect(canonicalPhone('BR', '(55) 99999-8888')).toBe('+5555999998888');
    expect(canonicalPhone('BR', '55 99999-8888')).toBe('+5555999998888');
    expect(canonicalPhone('BR', '55 55 99999-8888')).toBe('+5555999998888');
  });

  it('keeps the zero of a country that does not drop it', () => {
    expect(canonicalPhone('IT', '06 1234 5678')).toBe('+390612345678');
    expect(canonicalPhone('IT', '+39 06 1234 5678')).toBe('+390612345678');
  });

  it('takes a number from another country than the one of the field when it has a plus or 00', () => {
    expect(canonicalPhone('BR', '+351 912 345 678')).toBe('+351912345678');
    expect(canonicalPhone('BR', '00351 912 345 678')).toBe('+351912345678');
  });

  it('gives an empty phone back as empty, so an e-mail alone still works', () => {
    expect(canonicalPhone('BR', '')).toBe('');
    expect(canonicalPhone('BR', '   ')).toBe('');
  });

  it.each([
    ['letters', 'call me'],
    ['a script', 'javascript:alert(1)'],
    ['too few digits', '1234567'],
    ['a number with no digits after the code', '+55'],
    ['a plus with too few digits', '+123'],
    ['a plus with too many digits', `+${'1'.repeat(16)}`],
    ['a national number that is too long and has no country code', '11 98888 77770 1'],
    ['the double zero alone', '00'],
    ['the double zero and a short number', '00 123'],
    ['a first digit of zero after the plus', '+0 11 98888 7777'],
    ['a number above the typed bound', `+55${'1'.repeat(LIMITS.bookingPhoneInput)}`],
    ['a newline', '+55 11\n98888-7777'],
  ])('refuses %s', (_label, typed) => {
    expect(canonicalPhone('BR', typed)).toBeUndefined();
  });

  it('refuses a national number that is too long when no country code starts it', () => {
    expect(canonicalPhone('PT', '812 345 678 9')).toBeUndefined();
    expect(canonicalPhone('US', '9 415 555 0132')).toBeUndefined();
  });

  it('accepts the 8 to 15 digits of a chat number and nothing outside them', () => {
    expect(canonicalPhone('BR', '+1 234 567 8')).toBe('+12345678');
    expect(canonicalPhone('BR', '+1 234 567')).toBeUndefined();
    expect(canonicalPhone('BR', `+${'1'.repeat(15)}`)).toBe(`+${'1'.repeat(15)}`);
  });

  it('is the same again when written twice, so a retry does not change the guest', () => {
    for (const country of PHONE_COUNTRY_IDS) {
      const once = canonicalPhone(country, '0 11 98888-7777');
      if (once === undefined) continue;
      expect(canonicalPhone(country, once)).toBe(once);
    }
  });

  it('always gives a link to the number it wrote, the same number whatever the country of the field', () => {
    const countries: PhoneCountry[] = ['BR', 'PT', 'US'];
    for (const country of countries) {
      const written = canonicalPhone(country, '+55 11 98888-7777');
      expect(written).toBeDefined();
      expect(guestChatLink(written ?? '')).toBe('https://wa.me/5511988887777');
    }
  });
});

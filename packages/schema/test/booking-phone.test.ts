import { describe, expect, it } from 'vitest';
import { BOOKING_TIME_ZONES, PHONE_COUNTRY_IDS, type PhoneCountry } from '../src/index.ts';
import { canonicalPhone, PHONE_DIAL } from '../src/booking-phone.ts';
import { guestChatLink, phoneCountryOfZone } from '../src/booking-zone-country.ts';

const SHORTEST: Partial<Record<PhoneCountry, string>> = { CN: '1012345678' };

const exitOf = (country: PhoneCountry) => (country === 'AU' ? '0011' : '00');

const SAMPLES: Record<PhoneCountry, string> = {
  BR: '11988887777',
  PT: '912345678',
  AO: '923456789',
  MZ: '841234567',
  US: '4155550132',
  CA: '4165550123',
  MX: '5512345678',
  AR: '91112345678',
  CL: '912345678',
  CO: '3001234567',
  PE: '912345678',
  UY: '99123456',
  PY: '981123456',
  BO: '71234567',
  EC: '991234567',
  VE: '4121234567',
  CR: '83123456',
  PA: '61234567',
  GT: '51234567',
  DO: '8095550123',
  PR: '7875550123',
  CU: '51234567',
  ES: '612345678',
  FR: '612345678',
  DE: '15112345678',
  IT: '06123456789',
  NL: '612345678',
  BE: '470123456',
  CH: '791234567',
  AT: '664123456789',
  GB: '7911123456',
  IE: '8512345678',
  PL: '512345678',
  CZ: '601234567',
  SE: '7012345678',
  FI: '40123456789',
  GR: '6912345678',
  RO: '712345678',
  TR: '5321234567',
  RU: '9161234567',
  IL: '521234567',
  AE: '501234567',
  SA: '512345678',
  IR: '9121234567',
  EG: '1001234567',
  ZA: '821234567',
  NG: '8021234567',
  KE: '712345678',
  IN: '9876543210',
  PK: '3001234567',
  BD: '1712345678',
  NP: '9841234567',
  JP: '9012345678',
  KR: '1012345678',
  CN: '13800138000',
  HK: '51234567',
  TW: '912345678',
  SG: '81234567',
  ID: '812345678901',
  TH: '812345678',
  PH: '9171234567',
  AU: '412345678',
  NZ: '2112345678',
};

describe('the countries of the phone field', () => {
  it('lists each country once, with a dial code of digits and no leading zero', () => {
    expect(new Set(PHONE_COUNTRY_IDS).size).toBe(PHONE_COUNTRY_IDS.length);
    expect(new Set(Object.keys(PHONE_DIAL))).toEqual(new Set(PHONE_COUNTRY_IDS));
    for (const country of PHONE_COUNTRY_IDS) {
      expect(country).toMatch(/^[A-Z]{2}$/u);
      expect(PHONE_DIAL[country].dial).toMatch(/^[1-9]\d{0,2}$/u);
    }
  });

  it('gives every country a national length range of at least 7 digits, and a trunk prefix of one digit or none', () => {
    for (const country of PHONE_COUNTRY_IDS) {
      const { min, max, trunk } = PHONE_DIAL[country];
      expect(min).toBeGreaterThanOrEqual(7);
      expect(max).toBeGreaterThanOrEqual(min);
      expect(trunk).toMatch(/^\d?$/u);
    }
  });

  it('has a sample number inside the national length range for every country', () => {
    expect(new Set(Object.keys(SAMPLES))).toEqual(new Set(PHONE_COUNTRY_IDS));
    for (const country of PHONE_COUNTRY_IDS) {
      const { min, max } = PHONE_DIAL[country];
      expect(SAMPLES[country].length).toBeGreaterThanOrEqual(min);
      expect(SAMPLES[country].length).toBeLessThanOrEqual(max);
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

describe('the canonical phone of every country', () => {
  const variants = (country: PhoneCountry) => {
    const { dial, trunk } = PHONE_DIAL[country];
    const nsn = SAMPLES[country];
    const typed = [
      nsn,
      `${nsn.slice(0, 2)} ${nsn.slice(2)}`,
      `(${nsn.slice(0, 2)}) ${nsn.slice(2)}`,
      `${dial}${nsn}`,
      `${dial} ${nsn}`,
      `+${dial}${nsn}`,
      `+${dial} ${nsn.slice(0, 2)} ${nsn.slice(2)}`,
      `${exitOf(country)}${dial}${nsn}`,
      `${exitOf(country)} ${dial} ${nsn}`,
    ];
    if (trunk !== '') {
      typed.push(
        `${trunk}${nsn}`,
        `${trunk} ${nsn.slice(0, 2)} ${nsn.slice(2)}`,
        `${dial}${trunk}${nsn}`,
        `+${dial} ${trunk}${nsn}`,
      );
    }
    if (trunk !== '' && !`${exitOf(country)}${dial}${trunk}`.startsWith('0011')) {
      typed.push(`${exitOf(country)}${dial}${trunk}${nsn}`);
    }
    if (trunk === '0') typed.push(`+${dial} (0)${nsn}`, `+${dial} (0) ${nsn}`);
    return typed;
  };

  it.each(PHONE_COUNTRY_IDS)('writes every typing of a %s number as one text', (country) => {
    const expected = `+${PHONE_DIAL[country].dial}${SAMPLES[country]}`;
    for (const typed of variants(country)) {
      expect(canonicalPhone(country, typed), `${country}: ${typed}`).toBe(expected);
    }
  });

  it.each(PHONE_COUNTRY_IDS)(
    'takes a %s number with a plus whatever country is picked',
    (country) => {
      const expected = `+${PHONE_DIAL[country].dial}${SAMPLES[country]}`;
      for (const picked of ['BR', 'US', 'JP'] as const) {
        expect(canonicalPhone(picked, expected)).toBe(expected);
        expect(canonicalPhone(picked, `00${expected.slice(1)}`)).toBe(expected);
      }
    },
  );

  it.each(PHONE_COUNTRY_IDS)('refuses a %s number that is too short or too long', (country) => {
    const { dial, min, max } = PHONE_DIAL[country];
    const nsn = SAMPLES[country];
    const long = nsn.padEnd(max + 1, '9');
    expect(canonicalPhone(country, nsn.slice(0, min - 1)), `${country} short`).toBeUndefined();
    expect(canonicalPhone(country, `+${dial}${nsn.slice(0, min - 1)}`)).toBeUndefined();
    expect(canonicalPhone(country, long), `${country} long`).toBeUndefined();
    expect(canonicalPhone(country, `+${dial}${long}`)).toBeUndefined();
    expect(canonicalPhone(country, `${dial}${long}`)).toBeUndefined();
  });

  it.each(PHONE_COUNTRY_IDS.filter((country) => country !== 'RU' && country !== 'IT'))(
    'never saves a %s number that lost a digit after its trunk prefix as another number',
    (country) => {
      const { dial, min, trunk } = PHONE_DIAL[country];
      const lead = trunk === '' ? '0' : trunk;
      const lost = `${lead}${SAMPLES[country].slice(0, min - 1)}`;
      expect(canonicalPhone(country, lost), `${country}: ${lost}`).toBeUndefined();
      expect(
        canonicalPhone(country, `${dial}${lost}`),
        `${country}: ${dial}${lost}`,
      ).toBeUndefined();
      expect(
        canonicalPhone(country, `+${dial}${lost}`),
        `${country}: +${dial}${lost}`,
      ).toBeUndefined();
      expect(
        canonicalPhone(country, `+${dial} (${lead})${lost.slice(lead.length)}`),
      ).toBeUndefined();
    },
  );

  it.each(PHONE_COUNTRY_IDS)('takes the shortest national length of %s', (country) => {
    const { dial, min } = PHONE_DIAL[country];
    const shortest = SHORTEST[country] ?? SAMPLES[country].slice(0, min);
    expect(canonicalPhone(country, shortest)).toBe(`+${dial}${shortest}`);
  });

  it('is the same again when written twice, so a retry does not change the guest', () => {
    for (const country of PHONE_COUNTRY_IDS) {
      const once = canonicalPhone(country, SAMPLES[country]);
      expect(once).toBeDefined();
      expect(canonicalPhone(country, once ?? '')).toBe(once);
    }
  });
});

describe('the canonical phone, the cases that went wrong', () => {
  it.each([
    ['BR', '0 98888-7777'],
    ['BR', '+55 0 98888-7777'],
    ['FR', '06 12 34 56 7'],
    ['GB', '07911 12345'],
    ['GB', '+44 07911 12345'],
    ['US', '1 415 555 013'],
    ['US', '+1 1 415 555 013'],
    ['US', '1 115 555 0132'],
    ['ES', '012345678'],
    ['PT', '0912 345 678'],
    ['MX', '0 55 1234 5678'],
  ] as const)('refuses %s %s: one digit is missing, so it is not a number', (country, typed) => {
    expect(canonicalPhone(country, typed)).toBeUndefined();
  });

  it('keeps the Russian numbers that begin with 8 after the trunk 8', () => {
    expect(canonicalPhone('RU', '8 800 555 35 35')).toBe('+78005553535');
    expect(canonicalPhone('RU', '8 8 800 555 35 35')).toBeUndefined();
  });

  it.each([
    ['320 123 4567', '+393201234567'],
    ['391 234 5678', '+393912345678'],
    ['392 234 5678', '+393922345678'],
    ['393 234 5678', '+393932345678'],
    ['397 234 5678', '+393972345678'],
    ['39 320 123 4567', '+393201234567'],
    ['39 393 234 5678', '+393932345678'],
    ['+39 393 234 5678', '+393932345678'],
    ['06 1234 5678', '+390612345678'],
    ['39 06 1234 5678', '+390612345678'],
    ['320 123456', '+39320123456'],
  ])('writes the Italian number %s as %s', (typed, expected) => {
    expect(canonicalPhone('IT', typed)).toBe(expected);
  });

  it.each([['390 123 4567'], ['3 123 4567'], ['1 234 5678'], ['412 345 6789'], ['320 1234 56789']])(
    'refuses the Italian number %s',
    (typed) => {
      expect(canonicalPhone('IT', typed)).toBeUndefined();
    },
  );

  it('refuses an Irish number that also reads as the code and a short number, and takes it with a plus', () => {
    expect(canonicalPhone('IE', '353 98 25123')).toBeUndefined();
    expect(canonicalPhone('IE', '+353 98 25123')).toBe('+3539825123');
    expect(canonicalPhone('IE', '098 25123')).toBe('+3539825123');
  });

  it.each([
    ['SA', '51 234 567', undefined],
    ['SA', '512 345 678', '+966512345678'],
    ['SA', '0512 345 678', '+966512345678'],
    ['NG', '802 123 456', undefined],
    ['NG', '0802 123 4567', '+2348021234567'],
    ['GB', '07911 123456', '+447911123456'],
    ['CN', '138 0013 8000', '+8613800138000'],
    ['CN', '1380 013 800', undefined],
    ['CN', '010 1234 5678', '+861012345678'],
    ['CN', '021 1234 5678', '+862112345678'],
    ['CN', '0755 1234 5678', '+8675512345678'],
  ] as const)('checks the length table: %s %s', (country, typed, expected) => {
    expect(canonicalPhone(country, typed)).toBe(expected);
  });

  it('refuses an Argentine number that starts with the local mobile prefix 15', () => {
    expect(canonicalPhone('AR', '15 1234-5678')).toBeUndefined();
    expect(canonicalPhone('AR', '011 15 1234-5678')).toBeUndefined();
    expect(canonicalPhone('AR', '11 1234-5678')).toBe('+541112345678');
    expect(canonicalPhone('AR', '+54 9 11 1234-5678')).toBe('+5491112345678');
  });

  it('takes the old Mexican mobile form with a 1 after the code and writes it as the current one', () => {
    expect(canonicalPhone('MX', '+52 1 55 1234 5678')).toBe('+525512345678');
    expect(canonicalPhone('MX', '+52 55 1234 5678')).toBe('+525512345678');
    expect(canonicalPhone('MX', '1 55 1234 5678')).toBe('+525512345678');
    expect(canonicalPhone('MX', '52 1 55 1234 5678')).toBe('+525512345678');
    expect(canonicalPhone('MX', '+52 1 155 1234 567')).toBeUndefined();
    expect(canonicalPhone('MX', '+52 1 5512 3456')).toBeUndefined();
  });

  it('reads 0011 as the exit code of Australia only, and never as a number of the code 1', () => {
    expect(canonicalPhone('AU', '0011 65 8123 4567')).toBe('+6581234567');
    expect(canonicalPhone('AU', '0011 55 11 98888-7777')).toBe('+5511988887777');
    expect(canonicalPhone('AU', '0061 412 345 678')).toBeUndefined();
    expect(canonicalPhone('AU', '0412 345 678')).toBe('+61412345678');
    expect(canonicalPhone('BR', '0011 65 8123 4567')).toBeUndefined();
    expect(canonicalPhone('US', '0011 65 8123 4567')).toBeUndefined();
  });

  it.each([
    ['MX', '52 55 1234 5678', '+525512345678'],
    ['MX', '+52 55 1234 5678', '+525512345678'],
    ['CO', '57 300 123 4567', '+573001234567'],
    ['CL', '56 9 1234 5678', '+56912345678'],
    ['AR', '54 9 11 1234-5678', '+5491112345678'],
    ['AR', '011 1234-5678', '+541112345678'],
    ['DE', '49 151 12345678', '+4915112345678'],
    ['DE', '0151 12345678', '+4915112345678'],
    ['RU', '7 916 123-45-67', '+79161234567'],
    ['RU', '8 916 123-45-67', '+79161234567'],
    ['RU', '+7 916 123-45-67', '+79161234567'],
    ['RU', '8 800 555 35 35', '+78005553535'],
    ['RU', '800 555 35 35', '+78005553535'],
    ['RU', '+7 800 555 35 35', '+78005553535'],
    ['UY', '099 123 456', '+59899123456'],
    ['UY', '+598 99 123 456', '+59899123456'],
    ['PE', '(01) 234 5678', '+5112345678'],
    ['PE', '912 345 678', '+51912345678'],
    ['CN', '0755 1234 5678', '+8675512345678'],
    ['CN', '138 0013 8000', '+8613800138000'],
    ['GB', '+44 (0)20 7946 0958', '+442079460958'],
    ['GB', '020 7946 0958', '+442079460958'],
    ['BR', '+55 011 98888-7777', '+5511988887777'],
    ['BR', '55 011 8888-7777', '+551188887777'],
    ['BR', '(11) 98888-7777', '+5511988887777'],
    ['BR', '(55) 99999-8888', '+5555999998888'],
    ['BR', '55 55 99999-8888', '+5555999998888'],
    ['IT', '06 1234 5678', '+390612345678'],
    ['IT', '+39 06 1234 5678', '+390612345678'],
    ['US', '1 415 555 0132', '+14155550132'],
    ['US', '(415) 555-0132', '+14155550132'],
    ['PT', '351 912 345 678', '+351912345678'],
    ['PT', '912 345 678', '+351912345678'],
  ] as const)('writes %s %s as %s', (country, typed, expected) => {
    expect(canonicalPhone(country, typed)).toBe(expected);
  });

  it.each([
    ['BR', '98888-7777'],
    ['BR', '988887777'],
    ['BR', '3888-7777'],
    ['BR', '11 98888 77770 1'],
    ['BR', '+55 98888-7777'],
    ['PT', '812 345 678 9'],
    ['US', '9 415 555 0132'],
    ['MX', '1234 5678'],
    ['UY', '123456'],
    ['DE', '49 30'],
    ['RU', '916 123-45-6'],
  ] as const)('refuses %s %s, because it could be the wrong number', (country, typed) => {
    expect(canonicalPhone(country, typed)).toBeUndefined();
  });

  it('keeps the zero of Italy and drops the trunk zero of Brazil, whatever the code is typed with', () => {
    expect(canonicalPhone('IT', '+39 0612345678')).toBe('+390612345678');
    expect(canonicalPhone('BR', '+55 0 11 98888-7777')).toBe('+5511988887777');
  });

  it('takes a number from a country that is not on the list when it has a plus or 00 and 8 to 15 digits', () => {
    expect(canonicalPhone('BR', '+380 44 123 4567')).toBe('+380441234567');
    expect(canonicalPhone('BR', '00380 44 123 4567')).toBe('+380441234567');
    expect(canonicalPhone('BR', '+998 12345')).toBe('+99812345');
    expect(canonicalPhone('BR', '+998 1234')).toBeUndefined();
    expect(canonicalPhone('BR', `+${'9'.repeat(15)}`)).toBe(`+${'9'.repeat(15)}`);
    expect(canonicalPhone('BR', `+${'9'.repeat(16)}`)).toBeUndefined();
  });

  it('gives an empty phone back as empty, so an e-mail alone still works', () => {
    expect(canonicalPhone('BR', '')).toBe('');
    expect(canonicalPhone('BR', '   ')).toBe('');
  });

  it.each([
    ['letters', 'call me'],
    ['a script', 'javascript:alert(1)'],
    ['a plus with nothing after the code', '+55'],
    ['the double zero alone', '00'],
    ['a first digit of zero after the plus', '+0 11 98888 7777'],
    ['a number above the typed bound', `+55${'1'.repeat(40)}`],
    ['a newline', '+55 11\n98888-7777'],
    ['a plus in the middle', '11 +98888-7777'],
  ])('refuses %s', (_label, typed) => {
    expect(canonicalPhone('BR', typed)).toBeUndefined();
  });

  it('always gives a link to the number it wrote', () => {
    for (const country of PHONE_COUNTRY_IDS) {
      const written = canonicalPhone(country, SAMPLES[country]) ?? '';
      expect(guestChatLink(written, undefined)).toBe(`https://wa.me/${written.slice(1)}`);
    }
  });
});

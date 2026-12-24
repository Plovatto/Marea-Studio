import { describe, expect, it } from 'vitest';
import {
  cleanAnswers,
  contactAnswersFit,
  CONTACT_ERRORS,
  CONTACT_FIELD_TYPES,
  contactAnswerSchema,
  contactMessageBytes,
  contactRequestSchema,
  contactSignature,
  invalidAnswers,
  LIMITS,
  type ContactField,
} from '../src/index.ts';

const field = (index: number, type: ContactField['type'], required = true): ContactField => ({
  id: `field${String(index).padStart(6, '0')}`,
  type,
  required,
});

const one = (type: ContactField['type'], required = true) => [field(1, type, required)];

const clean = (type: ContactField['type'], value: string, required = true) =>
  cleanAnswers(one(type, required), { field000001: value });

const valid = (type: ContactField['type'], value: string, required = true) =>
  clean(type, value, required) !== undefined;

describe('answer to each field type', () => {
  it('accepts a name of 1 to 100 characters and counts an emoji once', () => {
    expect(valid('name', 'Ana')).toBe(true);
    expect(valid('name', 'a'.repeat(LIMITS.contactName))).toBe(true);
    expect(valid('name', 'a'.repeat(LIMITS.contactName + 1))).toBe(false);
    expect(valid('name', '😀'.repeat(LIMITS.contactName))).toBe(true);
    expect(valid('name', '😀'.repeat(LIMITS.contactName + 1))).toBe(false);
    expect(LIMITS.contactName).toBe(100);
  });

  it('refuses control characters and line breaks in a one-line field', () => {
    expect(valid('name', 'Ana\nSouza')).toBe(false);
    expect(valid('text', 'a\u0007b')).toBe(false);
    expect(valid('text', 'a\u0000b')).toBe(false);
    expect(valid('name', 'a\u2028b')).toBe(false);
  });

  it('accepts a real e-mail address and nothing else', () => {
    expect(valid('email', 'ana@example.test')).toBe(true);
    expect(valid('email', '  ana@example.test  ')).toBe(true);
    for (const wrong of ['ana', 'ana@', '@example.test', 'ana@example', 'a b@example.test']) {
      expect(valid('email', wrong)).toBe(false);
    }
    expect(valid('email', `${'a'.repeat(250)}@x.co`)).toBe(false);
  });

  it('accepts a phone number with 5 to 15 digits and the usual separators', () => {
    for (const phone of ['+55 (11) 91234-5678', '11 91234 5678', '12345', '123456789012345']) {
      expect(valid('phone', phone)).toBe(true);
    }
    for (const wrong of ['1234', '1234567890123456', 'abcdefgh', '11 9123x', '+55++11 91234']) {
      expect(valid('phone', wrong)).toBe(false);
    }
    expect(valid('phone', `12345${'-'.repeat(LIMITS.contactPhoneMax - 5)}`)).toBe(true);
    expect(valid('phone', `12345${'-'.repeat(LIMITS.contactPhoneMax - 4)}`)).toBe(false);
  });

  it('accepts a short text of 1 to 200 characters', () => {
    expect(valid('text', 'a'.repeat(LIMITS.contactText))).toBe(true);
    expect(valid('text', 'a'.repeat(LIMITS.contactText + 1))).toBe(false);
    expect(LIMITS.contactText).toBe(200);
  });

  it('accepts a long text of 1 to 4000 characters with line breaks and emoji', () => {
    expect(valid('long_text', 'a'.repeat(LIMITS.contactLongText))).toBe(true);
    expect(valid('long_text', 'a'.repeat(LIMITS.contactLongText + 1))).toBe(false);
    expect(valid('long_text', '😀'.repeat(LIMITS.contactLongText))).toBe(true);
    expect(clean('long_text', 'one\r\ntwo\nthree')).toEqual({ field000001: 'one\ntwo\nthree' });
    expect(LIMITS.contactLongText).toBe(4000);
  });

  it('has a rule for every field type of the contract', () => {
    for (const type of CONTACT_FIELD_TYPES) {
      expect(valid(type, type === 'email' ? 'a@b.co' : '12345')).toBe(true);
    }
  });

  it('turns a tab into a space like the other plain text fields', () => {
    expect(clean('text', 'one\ttwo')).toEqual({ field000001: 'one two' });
    expect(clean('name', '\tAna\t')).toEqual({ field000001: 'Ana' });
    expect(clean('long_text', 'a\tb\nc')).toEqual({ field000001: 'a b\nc' });
  });

  it('trims, normalizes accents and keeps the text otherwise', () => {
    expect(clean('name', '  Joa\u0303o  ')).toEqual({ field000001: 'João' });
    expect(clean('text', 'Preço 😀')).toEqual({ field000001: 'Preço 😀' });
  });

  it('refuses an empty or blank answer to a required field and stores an empty optional one', () => {
    for (const type of CONTACT_FIELD_TYPES) {
      expect(valid(type, '')).toBe(false);
      expect(valid(type, '   ')).toBe(false);
      expect(clean(type, '  ', false)).toEqual({ field000001: '' });
    }
  });

  it('still checks an optional field that was filled in', () => {
    expect(valid('email', 'not an e-mail', false)).toBe(false);
    expect(valid('phone', '12', false)).toBe(false);
  });
});

describe('the set of answers', () => {
  const fields = [field(1, 'name'), field(2, 'email'), field(3, 'long_text', false)];
  const given = { field000001: 'Ana', field000002: 'ana@example.test', field000003: '' };

  it('needs exactly the fields of the form', () => {
    expect(cleanAnswers(fields, given)).toEqual(given);
    expect(
      cleanAnswers(fields, { field000001: 'Ana', field000002: 'ana@example.test' }),
    ).toBeUndefined();
    expect(cleanAnswers(fields, { ...given, field000004: 'extra' })).toBeUndefined();
    expect(cleanAnswers(fields, {})).toBeUndefined();
  });

  it('does not take a field from the prototype', () => {
    const inherited = Object.create({ field000001: 'Ana' }) as Record<string, string>;

    expect(cleanAnswers(one('name'), inherited)).toBeUndefined();
  });

  it('refuses a form with one wrong answer and names it for the page', () => {
    const wrong = { ...given, field000002: 'nope' };

    expect(cleanAnswers(fields, wrong)).toBeUndefined();
    expect(invalidAnswers(fields, wrong)).toEqual(['field000002']);
    expect(invalidAnswers(fields, { ...given, field000001: ' ' })).toEqual(['field000001']);
    expect(invalidAnswers(fields, given)).toEqual([]);
    expect(invalidAnswers(fields, {})).toEqual(['field000001', 'field000002']);
  });

  it('says whether the stored answers fit in 8 KB, counting bytes', () => {
    const fits = { field000001: '😀'.repeat(2043) + 'ab' };
    const over = { field000001: `${fits.field000001}c` };

    expect(contactAnswersFit(fits)).toBe(true);
    expect(contactAnswersFit(over)).toBe(false);
    expect(contactAnswersFit({ field000001: '日'.repeat(2731) })).toBe(false);
  });

  it('measures the message in bytes', () => {
    expect(contactMessageBytes('abc')).toBe(3);
    expect(contactMessageBytes('😀')).toBe(4);
    expect(contactMessageBytes('ç')).toBe(2);
    expect(LIMITS.contactMessageBytes).toBe(8192);
  });
});

describe('form signature', () => {
  const fields = [field(1, 'name'), field(2, 'email')];

  it('changes with the id, the type, the order and the required flag, and with nothing else', () => {
    const signature = contactSignature(fields);

    expect(signature).toBe('field000001:name:1|field000002:email:1');
    expect(contactSignature([...fields].reverse())).not.toBe(signature);
    expect(contactSignature([field(1, 'text'), field(2, 'email')])).not.toBe(signature);
    expect(contactSignature([field(1, 'name', false), field(2, 'email')])).not.toBe(signature);
    expect(contactSignature([field(3, 'name'), field(2, 'email')])).not.toBe(signature);
  });

  it('fits the request for the largest form', () => {
    const largest = Array.from({ length: LIMITS.contactFields }, (_, index) => ({
      ...field(index, 'long_text'),
      id: 'z'.repeat(24),
    }));

    expect(contactSignature(largest).length).toBeLessThanOrEqual(LIMITS.contactSignature);
  });
});

describe('request of the page', () => {
  const body = {
    requestId: '0b0d0f4a-7c6e-4e0b-9d57-5d0f6a5f8a11',
    form: 'field000001:name:1',
    answers: { field000001: 'Ana' },
    turnstile: 'token',
  };
  const parses = (patch: object) => contactRequestSchema.safeParse({ ...body, ...patch }).success;

  it('accepts the request as the page builds it', () => {
    expect(parses({})).toBe(true);
  });

  it('refuses an unknown or a missing key', () => {
    expect(parses({ extra: 1 })).toBe(false);
    for (const key of Object.keys(body)) {
      const { [key as keyof typeof body]: removed, ...rest } = body;
      expect(removed).toBeDefined();
      expect(contactRequestSchema.safeParse(rest).success).toBe(false);
    }
  });

  it('wants a request id of 16 to 64 letters, digits, dash and underscore', () => {
    expect(parses({ requestId: 'a'.repeat(16) })).toBe(true);
    expect(parses({ requestId: 'a'.repeat(64) })).toBe(true);
    expect(parses({ requestId: 'a'.repeat(15) })).toBe(false);
    expect(parses({ requestId: 'a'.repeat(65) })).toBe(false);
    expect(parses({ requestId: `${'a'.repeat(15)}!` })).toBe(false);
    expect(parses({ requestId: `${'a'.repeat(15)} ` })).toBe(false);
  });

  it('wants answers keyed by field ids, at most 8, with text values', () => {
    expect(parses({ answers: { Bad: 'x' } })).toBe(false);
    expect(parses({ answers: { field000001: 5 } })).toBe(false);
    expect(parses({ answers: [] })).toBe(false);
    const many = Object.fromEntries(
      Array.from({ length: LIMITS.contactFields + 1 }, (_, index) => [
        `field${String(index).padStart(6, '0')}`,
        'x',
      ]),
    );
    expect(parses({ answers: many })).toBe(false);
    expect(parses({ answers: { field000001: 'x'.repeat(LIMITS.contactLongText * 2 + 1) } })).toBe(
      false,
    );
  });

  it('limits the token and the signature', () => {
    expect(parses({ turnstile: '' })).toBe(false);
    expect(parses({ turnstile: 'x'.repeat(2049) })).toBe(false);
    expect(parses({ form: '' })).toBe(false);
    expect(parses({ form: 'x'.repeat(LIMITS.contactSignature + 1) })).toBe(false);
  });
});

describe('answer of the endpoint', () => {
  it('knows success and each error code of the list, and nothing else', () => {
    expect(contactAnswerSchema.safeParse({ ok: true }).success).toBe(true);
    for (const error of CONTACT_ERRORS) {
      expect(contactAnswerSchema.safeParse({ error }).success).toBe(true);
    }
    expect(contactAnswerSchema.safeParse({ error: 'asaas.unavailable' }).success).toBe(false);
    expect(contactAnswerSchema.safeParse({ ok: false }).success).toBe(false);
    expect(contactAnswerSchema.safeParse({}).success).toBe(false);
  });
});

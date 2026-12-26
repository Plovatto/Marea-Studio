import { LIMITS } from './limits.ts';
import { PHONE_TEXT } from './location.ts';
import { isChatNumber, phoneDigits } from './whatsapp.ts';

export const PHONE_COUNTRY_IDS = [
  'BR',
  'PT',
  'AO',
  'MZ',
  'US',
  'CA',
  'MX',
  'AR',
  'CL',
  'CO',
  'PE',
  'UY',
  'PY',
  'BO',
  'EC',
  'VE',
  'CR',
  'PA',
  'GT',
  'DO',
  'PR',
  'CU',
  'ES',
  'FR',
  'DE',
  'IT',
  'NL',
  'BE',
  'CH',
  'AT',
  'GB',
  'IE',
  'PL',
  'CZ',
  'SE',
  'FI',
  'GR',
  'RO',
  'TR',
  'RU',
  'IL',
  'AE',
  'SA',
  'IR',
  'EG',
  'ZA',
  'NG',
  'KE',
  'IN',
  'PK',
  'BD',
  'NP',
  'JP',
  'KR',
  'CN',
  'HK',
  'TW',
  'SG',
  'ID',
  'TH',
  'PH',
  'AU',
  'NZ',
] as const;

export type PhoneCountry = (typeof PHONE_COUNTRY_IDS)[number];

interface DialRule {
  dial: string;
  trunk: string;
  min: number;
  max: number;
  shape?: RegExp;
  trunkMayLead?: true;
  mobileLead?: string;
  exit?: string;
}

const NORTH_AMERICA = /^[2-9]\d{9}$/u;

export const PHONE_DIAL: Readonly<Record<PhoneCountry, DialRule>> = {
  BR: { dial: '55', trunk: '0', min: 10, max: 11 },
  PT: { dial: '351', trunk: '', min: 9, max: 9 },
  AO: { dial: '244', trunk: '', min: 9, max: 9 },
  MZ: { dial: '258', trunk: '', min: 8, max: 9 },
  US: { dial: '1', trunk: '1', min: 10, max: 10, shape: NORTH_AMERICA },
  CA: { dial: '1', trunk: '1', min: 10, max: 10, shape: NORTH_AMERICA },
  MX: {
    dial: '52',
    trunk: '',
    min: 10,
    max: 11,
    shape: /^(?:1[2-9]\d{9}|[2-9]\d{9})$/u,
    mobileLead: '1',
  },
  AR: { dial: '54', trunk: '0', min: 10, max: 11, shape: /^(?!15)[1-9]\d{9,10}$/u },
  CL: { dial: '56', trunk: '', min: 9, max: 9 },
  CO: { dial: '57', trunk: '', min: 10, max: 10 },
  PE: { dial: '51', trunk: '0', min: 8, max: 9 },
  UY: { dial: '598', trunk: '0', min: 8, max: 8 },
  PY: { dial: '595', trunk: '0', min: 8, max: 9 },
  BO: { dial: '591', trunk: '', min: 8, max: 8 },
  EC: { dial: '593', trunk: '0', min: 8, max: 9 },
  VE: { dial: '58', trunk: '0', min: 10, max: 10 },
  CR: { dial: '506', trunk: '', min: 8, max: 8 },
  PA: { dial: '507', trunk: '', min: 7, max: 8 },
  GT: { dial: '502', trunk: '', min: 8, max: 8 },
  DO: { dial: '1', trunk: '1', min: 10, max: 10, shape: NORTH_AMERICA },
  PR: { dial: '1', trunk: '1', min: 10, max: 10, shape: NORTH_AMERICA },
  CU: { dial: '53', trunk: '0', min: 8, max: 8 },
  ES: { dial: '34', trunk: '', min: 9, max: 9 },
  FR: { dial: '33', trunk: '0', min: 9, max: 9 },
  DE: { dial: '49', trunk: '0', min: 7, max: 11 },
  IT: { dial: '39', trunk: '', min: 8, max: 11, shape: /^(?:0\d{7,10}|3\d{8,9})$/u },
  NL: { dial: '31', trunk: '0', min: 9, max: 9 },
  BE: { dial: '32', trunk: '0', min: 8, max: 9 },
  CH: { dial: '41', trunk: '0', min: 9, max: 9 },
  AT: { dial: '43', trunk: '0', min: 7, max: 12 },
  GB: { dial: '44', trunk: '0', min: 10, max: 10 },
  IE: { dial: '353', trunk: '0', min: 7, max: 10 },
  PL: { dial: '48', trunk: '', min: 9, max: 9 },
  CZ: { dial: '420', trunk: '', min: 9, max: 9 },
  SE: { dial: '46', trunk: '0', min: 7, max: 10 },
  FI: { dial: '358', trunk: '0', min: 7, max: 11 },
  GR: { dial: '30', trunk: '', min: 10, max: 10 },
  RO: { dial: '40', trunk: '0', min: 9, max: 9 },
  TR: { dial: '90', trunk: '0', min: 10, max: 10 },
  RU: { dial: '7', trunk: '8', min: 10, max: 10, trunkMayLead: true },
  IL: { dial: '972', trunk: '0', min: 8, max: 9 },
  AE: { dial: '971', trunk: '0', min: 8, max: 9 },
  SA: { dial: '966', trunk: '0', min: 9, max: 9 },
  IR: { dial: '98', trunk: '0', min: 10, max: 10 },
  EG: { dial: '20', trunk: '0', min: 8, max: 10 },
  ZA: { dial: '27', trunk: '0', min: 9, max: 9 },
  NG: { dial: '234', trunk: '0', min: 10, max: 10 },
  KE: { dial: '254', trunk: '0', min: 9, max: 9 },
  IN: { dial: '91', trunk: '0', min: 10, max: 10 },
  PK: { dial: '92', trunk: '0', min: 9, max: 10 },
  BD: { dial: '880', trunk: '0', min: 8, max: 10 },
  NP: { dial: '977', trunk: '0', min: 8, max: 10 },
  JP: { dial: '81', trunk: '0', min: 9, max: 10 },
  KR: { dial: '82', trunk: '0', min: 8, max: 10 },
  CN: {
    dial: '86',
    trunk: '0',
    min: 10,
    max: 11,
    shape: /^(?:1[3-9]\d{9}|10\d{8}|[2-9]\d{9,10})$/u,
  },
  HK: { dial: '852', trunk: '', min: 8, max: 8 },
  TW: { dial: '886', trunk: '0', min: 8, max: 9 },
  SG: { dial: '65', trunk: '', min: 8, max: 8 },
  ID: { dial: '62', trunk: '0', min: 8, max: 12 },
  TH: { dial: '66', trunk: '0', min: 8, max: 9 },
  PH: { dial: '63', trunk: '0', min: 8, max: 10 },
  AU: { dial: '61', trunk: '0', min: 9, max: 9, exit: '0011' },
  NZ: { dial: '64', trunk: '0', min: 8, max: 10 },
};

const INTERNATIONAL_PREFIX = '00';

const LONG_EXIT_PREFIX = '0011';

const DIAL_LENGTHS = [1, 2, 3];

function ruleOfDial(digits: string): DialRule | undefined {
  for (const length of DIAL_LENGTHS) {
    const dial = digits.slice(0, length);
    const found = PHONE_COUNTRY_IDS.map((id) => PHONE_DIAL[id]).find((rule) => rule.dial === dial);
    if (found) return found;
  }
  return undefined;
}

function fits(rule: DialRule, national: string): boolean {
  if (national.length < rule.min || national.length > rule.max) return false;
  return rule.shape ? rule.shape.test(national) : !national.startsWith('0');
}

function withoutLegacyLead(rule: DialRule, national: string): string {
  const { mobileLead, max } = rule;
  return mobileLead !== undefined && national.length === max && national.startsWith(mobileLead)
    ? national.slice(mobileLead.length)
    : national;
}

function nationalOf(rule: DialRule, digits: string): string | undefined {
  const { trunk } = rule;
  if (trunk !== '' && digits.startsWith(trunk)) {
    const without = digits.slice(trunk.length);
    if (fits(rule, without)) return withoutLegacyLead(rule, without);
    if (!rule.trunkMayLead) return undefined;
  }
  return fits(rule, digits) ? withoutLegacyLead(rule, digits) : undefined;
}

function internationalNumber(digits: string): string | undefined {
  const rule = ruleOfDial(digits);
  if (!rule) return digits;
  const national = nationalOf(rule, digits.slice(rule.dial.length));
  return national === undefined ? undefined : rule.dial + national;
}

function localNumber(country: PhoneCountry, digits: string): string | undefined {
  const rule = PHONE_DIAL[country];
  const afterCode = digits.startsWith(rule.dial) ? digits.slice(rule.dial.length) : undefined;
  const coded = afterCode === undefined ? undefined : nationalOf(rule, afterCode);
  if (afterCode !== undefined && rule.trunk !== '' && afterCode.startsWith(rule.trunk)) {
    return coded === undefined ? undefined : rule.dial + coded;
  }
  const typed = nationalOf(rule, digits);
  if (typed !== undefined && coded !== undefined && typed !== coded) return undefined;
  const national = typed ?? coded;
  return national === undefined ? undefined : rule.dial + national;
}

function fullNumber(country: PhoneCountry, text: string, digits: string): string | undefined {
  if (text.startsWith('+')) return internationalNumber(digits);
  const exit = PHONE_DIAL[country].exit ?? INTERNATIONAL_PREFIX;
  if (text.startsWith(LONG_EXIT_PREFIX) && exit !== LONG_EXIT_PREFIX) return undefined;
  if (text.startsWith(exit)) return internationalNumber(digits.slice(exit.length));
  return localNumber(country, digits);
}

export function canonicalPhone(country: PhoneCountry, typed: string): string | undefined {
  const text = typed.trim();
  if (text === '') return '';
  if (text.length > LIMITS.bookingPhoneInput || !PHONE_TEXT.test(text)) return undefined;
  const full = fullNumber(country, text, phoneDigits(text));
  return full !== undefined && isChatNumber(full) ? `+${full}` : undefined;
}

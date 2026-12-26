import { LIMITS } from './limits.ts';
import { isPhone } from './location.ts';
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
  trunk: boolean;
  max?: number;
}

export const PHONE_DIAL: Readonly<Record<PhoneCountry, DialRule>> = {
  BR: { dial: '55', trunk: true, max: 11 },
  PT: { dial: '351', trunk: false, max: 9 },
  AO: { dial: '244', trunk: false },
  MZ: { dial: '258', trunk: false },
  US: { dial: '1', trunk: false, max: 10 },
  CA: { dial: '1', trunk: false, max: 10 },
  MX: { dial: '52', trunk: false },
  AR: { dial: '54', trunk: true },
  CL: { dial: '56', trunk: false },
  CO: { dial: '57', trunk: false },
  PE: { dial: '51', trunk: false },
  UY: { dial: '598', trunk: false },
  PY: { dial: '595', trunk: true },
  BO: { dial: '591', trunk: false },
  EC: { dial: '593', trunk: true },
  VE: { dial: '58', trunk: true },
  CR: { dial: '506', trunk: false },
  PA: { dial: '507', trunk: false },
  GT: { dial: '502', trunk: false },
  DO: { dial: '1', trunk: false, max: 10 },
  PR: { dial: '1', trunk: false, max: 10 },
  CU: { dial: '53', trunk: false },
  ES: { dial: '34', trunk: false, max: 9 },
  FR: { dial: '33', trunk: true, max: 9 },
  DE: { dial: '49', trunk: true },
  IT: { dial: '39', trunk: false },
  NL: { dial: '31', trunk: true, max: 9 },
  BE: { dial: '32', trunk: true, max: 9 },
  CH: { dial: '41', trunk: true, max: 9 },
  AT: { dial: '43', trunk: true },
  GB: { dial: '44', trunk: true, max: 10 },
  IE: { dial: '353', trunk: true },
  PL: { dial: '48', trunk: false, max: 9 },
  CZ: { dial: '420', trunk: false },
  SE: { dial: '46', trunk: true },
  FI: { dial: '358', trunk: true },
  GR: { dial: '30', trunk: false },
  RO: { dial: '40', trunk: true },
  TR: { dial: '90', trunk: true, max: 10 },
  RU: { dial: '7', trunk: false },
  IL: { dial: '972', trunk: true },
  AE: { dial: '971', trunk: true },
  SA: { dial: '966', trunk: true },
  IR: { dial: '98', trunk: true },
  EG: { dial: '20', trunk: true },
  ZA: { dial: '27', trunk: true, max: 9 },
  NG: { dial: '234', trunk: true },
  KE: { dial: '254', trunk: true },
  IN: { dial: '91', trunk: true, max: 10 },
  PK: { dial: '92', trunk: true },
  BD: { dial: '880', trunk: true },
  NP: { dial: '977', trunk: false },
  JP: { dial: '81', trunk: true, max: 10 },
  KR: { dial: '82', trunk: true, max: 10 },
  CN: { dial: '86', trunk: false, max: 11 },
  HK: { dial: '852', trunk: false, max: 8 },
  TW: { dial: '886', trunk: true },
  SG: { dial: '65', trunk: false, max: 8 },
  ID: { dial: '62', trunk: true },
  TH: { dial: '66', trunk: true },
  PH: { dial: '63', trunk: true },
  AU: { dial: '61', trunk: true, max: 9 },
  NZ: { dial: '64', trunk: true },
};

const INTERNATIONAL_PREFIX = '00';

const TRUNK_PREFIX = '0';

function nationalNumber(country: PhoneCountry, digits: string): string | undefined {
  const {
    dial,
    trunk,
    max = LIMITS.whatsappPhoneMax - PHONE_DIAL[country].dial.length,
  } = PHONE_DIAL[country];
  const plain =
    trunk && digits.startsWith(TRUNK_PREFIX) ? digits.slice(TRUNK_PREFIX.length) : digits;
  if (plain.length <= max) return plain;
  const rest = plain.startsWith(dial) ? plain.slice(dial.length) : undefined;
  return rest !== undefined && rest.length <= max ? rest : undefined;
}

function fullNumber(country: PhoneCountry, text: string, digits: string): string | undefined {
  if (text.startsWith('+')) return digits;
  if (text.startsWith(INTERNATIONAL_PREFIX)) return digits.slice(INTERNATIONAL_PREFIX.length);
  const national = nationalNumber(country, digits);
  return national === undefined ? undefined : PHONE_DIAL[country].dial + national;
}

export function canonicalPhone(country: PhoneCountry, typed: string): string | undefined {
  const text = typed.trim();
  if (text === '') return '';
  if (text.length > LIMITS.bookingPhoneInput || !isPhone(text)) return undefined;
  const full = fullNumber(country, text, phoneDigits(text));
  return full !== undefined && isChatNumber(full) ? `+${full}` : undefined;
}

import type { BookingTimeZone } from './booking.ts';
import type { PhoneCountry } from './booking-phone-ids.ts';
import { phoneDigits, whatsappChatLink } from './contact-links.ts';

const ZONE_COUNTRY: Readonly<Record<BookingTimeZone, PhoneCountry>> = {
  UTC: 'BR',
  'America/Sao_Paulo': 'BR',
  'America/Manaus': 'BR',
  'America/Belem': 'BR',
  'America/Fortaleza': 'BR',
  'America/Recife': 'BR',
  'America/Bahia': 'BR',
  'America/Cuiaba': 'BR',
  'America/Campo_Grande': 'BR',
  'America/Rio_Branco': 'BR',
  'America/Noronha': 'BR',
  'America/Argentina/Buenos_Aires': 'AR',
  'America/Santiago': 'CL',
  'America/Montevideo': 'UY',
  'America/Asuncion': 'PY',
  'America/La_Paz': 'BO',
  'America/Bogota': 'CO',
  'America/Lima': 'PE',
  'America/Caracas': 'VE',
  'America/Guayaquil': 'EC',
  'America/Mexico_City': 'MX',
  'America/Cancun': 'MX',
  'America/Panama': 'PA',
  'America/Costa_Rica': 'CR',
  'America/Guatemala': 'GT',
  'America/Havana': 'CU',
  'America/Santo_Domingo': 'DO',
  'America/Puerto_Rico': 'PR',
  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Phoenix': 'US',
  'America/Los_Angeles': 'US',
  'America/Anchorage': 'US',
  'Pacific/Honolulu': 'US',
  'America/Toronto': 'CA',
  'America/Vancouver': 'CA',
  'America/Halifax': 'CA',
  'America/St_Johns': 'CA',
  'Atlantic/Azores': 'PT',
  'Europe/Lisbon': 'PT',
  'Europe/London': 'GB',
  'Europe/Dublin': 'IE',
  'Europe/Madrid': 'ES',
  'Europe/Paris': 'FR',
  'Europe/Berlin': 'DE',
  'Europe/Rome': 'IT',
  'Europe/Amsterdam': 'NL',
  'Europe/Brussels': 'BE',
  'Europe/Zurich': 'CH',
  'Europe/Vienna': 'AT',
  'Europe/Warsaw': 'PL',
  'Europe/Prague': 'CZ',
  'Europe/Stockholm': 'SE',
  'Europe/Athens': 'GR',
  'Europe/Helsinki': 'FI',
  'Europe/Bucharest': 'RO',
  'Europe/Istanbul': 'TR',
  'Europe/Moscow': 'RU',
  'Africa/Lagos': 'NG',
  'Africa/Cairo': 'EG',
  'Africa/Johannesburg': 'ZA',
  'Africa/Nairobi': 'KE',
  'Asia/Jerusalem': 'IL',
  'Asia/Riyadh': 'SA',
  'Asia/Dubai': 'AE',
  'Asia/Tehran': 'IR',
  'Asia/Karachi': 'PK',
  'Asia/Kolkata': 'IN',
  'Asia/Kathmandu': 'NP',
  'Asia/Dhaka': 'BD',
  'Asia/Bangkok': 'TH',
  'Asia/Jakarta': 'ID',
  'Asia/Singapore': 'SG',
  'Asia/Hong_Kong': 'HK',
  'Asia/Shanghai': 'CN',
  'Asia/Taipei': 'TW',
  'Asia/Manila': 'PH',
  'Asia/Tokyo': 'JP',
  'Asia/Seoul': 'KR',
  'Australia/Perth': 'AU',
  'Australia/Adelaide': 'AU',
  'Australia/Brisbane': 'AU',
  'Australia/Sydney': 'AU',
  'Pacific/Auckland': 'NZ',
};

export const phoneCountryOfZone = (zone: BookingTimeZone): PhoneCountry => ZONE_COUNTRY[zone];

const BRAZIL_LOCAL_NUMBER = /^[1-9]\d{9,10}$/u;

export function guestChatLink(
  typed: string,
  zone: BookingTimeZone | undefined,
  message = '',
): string | undefined {
  const text = typed.trim();
  const digits = phoneDigits(text);
  if (text.startsWith('+')) return whatsappChatLink(digits, message);
  if (text.startsWith('00')) return whatsappChatLink(digits.slice(2), message);
  const brazilian = zone !== undefined && phoneCountryOfZone(zone) === 'BR' && zone !== 'UTC';
  if (brazilian && BRAZIL_LOCAL_NUMBER.test(digits))
    return whatsappChatLink(`55${digits}`, message);
  return undefined;
}

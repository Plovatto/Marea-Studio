import { z } from 'zod';
import { id, line, paragraph } from './fields.ts';
import { LIMITS } from './limits.ts';
import { phoneDigits } from './whatsapp.ts';

export const PHONE_TEXT = /^\+?[\d(][\d ().-]*\d$/u;

export const isPhone = (value: string) => {
  if (value === '') return true;
  const count = phoneDigits(value).length;
  return (
    PHONE_TEXT.test(value) && count >= LIMITS.locationPhoneMin && count <= LIMITS.locationPhoneMax
  );
};

const hoursLines = (value: string) => value.split('\n').length <= LIMITS.locationHoursLines;

export const locationConfig = z.strictObject({
  sectionId: id,
  address: line(0, LIMITS.locationAddress),
  hours: paragraph(0, LIMITS.locationHours).refine(hoursLines, 'has too many lines'),
  phone: line(0, LIMITS.locationPhone).refine(isPhone, 'is not a phone number'),
});

export type LocationConfig = z.infer<typeof locationConfig>;

export function directionsLink(address: string): string | undefined {
  if (address === '') return undefined;
  const link = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  return link.length > LIMITS.directionsUrl ? undefined : link;
}

export function phoneLink(phone: string): string | undefined {
  if (phone === '' || !isPhone(phone)) return undefined;
  return `tel:${phone.startsWith('+') ? '+' : ''}${phoneDigits(phone)}`;
}

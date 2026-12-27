import { LIMITS } from './limits.ts';

const PHONE_DIGITS = new RegExp(
  `^[1-9][0-9]{${String(LIMITS.whatsappPhoneMin - 1)},${String(LIMITS.whatsappPhoneMax - 1)}}$`,
  'u',
);

export const PHONE_TEXT = /^\+?[\d(][\d ().-]*\d$/u;

export const isChatNumber = (digits: string): boolean => PHONE_DIGITS.test(digits);

export const phoneDigits = (typed: string): string => typed.replaceAll(/\D/gu, '');

export const cleanTypedPhone = (typed: string): string =>
  typed
    .replaceAll(/\p{Cf}/gu, '')
    .replaceAll(/\p{Zs}/gu, ' ')
    .replaceAll(/\p{Pd}/gu, '-')
    .trim();

export function whatsappChatLink(typed: string, message = ''): string | undefined {
  const phone = phoneDigits(typed);
  if (!isChatNumber(phone)) return undefined;
  const text = message === '' ? '' : `?text=${encodeURIComponent(message)}`;
  return `https://wa.me/${phone}${text}`;
}

export const whatsappLink = (config: { phone: string; message: string }): string | undefined =>
  isChatNumber(config.phone) ? whatsappChatLink(config.phone, config.message) : undefined;

export const isPhone = (value: string) => {
  if (value === '') return true;
  const count = phoneDigits(value).length;
  return (
    PHONE_TEXT.test(value) && count >= LIMITS.locationPhoneMin && count <= LIMITS.locationPhoneMax
  );
};

export function directionsLink(address: string): string | undefined {
  if (address === '') return undefined;
  const link = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  return link.length > LIMITS.directionsUrl ? undefined : link;
}

export function phoneLink(phone: string): string | undefined {
  if (phone === '' || !isPhone(phone)) return undefined;
  return `tel:${phone.startsWith('+') ? '+' : ''}${phoneDigits(phone)}`;
}

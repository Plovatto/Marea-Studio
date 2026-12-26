import type { Locale } from '@marea/i18n';
import { PHONE_COUNTRY_IDS, type PhoneCountry } from '@marea/schema';
import { PHONE_DIAL } from '@marea/schema/booking-phone';

export function countryOptions(lang: Locale): { id: PhoneCountry; text: string }[] {
  const names = new Intl.DisplayNames(lang, { type: 'region' });
  const collator = new Intl.Collator(lang);
  return PHONE_COUNTRY_IDS.map((id) => ({
    id,
    text: `${names.of(id) ?? id} (+${PHONE_DIAL[id].dial})`,
  })).sort((left, right) => collator.compare(left.text, right.text));
}

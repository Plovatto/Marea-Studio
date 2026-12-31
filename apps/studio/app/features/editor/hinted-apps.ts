import {
  booking as bookingCatalog,
  contact as contactCatalog,
  createTranslator,
  location as locationCatalog,
  newsletter as newsletterCatalog,
} from '@marea/i18n';
import { hostsSection, type AppId, type Site } from '@marea/schema';
import type { Section } from '../../lib/sections.ts';
import type { AppHintView } from './apps/app-hint.tsx';

const HINTED_APPS = {
  map: { app: 'location', texts: createTranslator(locationCatalog) },
  contact: { app: 'contact_form', texts: createTranslator(contactCatalog) },
  newsletter: { app: 'mailing_list', texts: createTranslator(newsletterCatalog) },
  booking: { app: 'booking', texts: createTranslator(bookingCatalog) },
} as const;

const hintedOf = (type: Section['type']) =>
  Object.entries(HINTED_APPS).find(([hinted]) => hinted === type)?.[1];

export function appHintOf(
  site: Site,
  section: Section,
  onOpen: (app: AppId) => void,
): AppHintView | undefined {
  const hinted = hintedOf(section.type);
  if (!hinted) return undefined;
  const { app, texts } = hinted;
  if (hostsSection(site.apps, app, section.id)) return undefined;
  return {
    texts,
    onOpen: () => {
      onOpen(app);
    },
  };
}

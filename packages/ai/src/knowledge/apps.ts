import type { Locale } from '@marea/i18n';
import { APP_IDS, type AppId } from '@marea/schema';
import { quoted, tApps, tLocation, tTranslation, tWhatsapp } from './labels.ts';

interface AppText {
  name: string;
  summary: string;
  steps: readonly string[];
}

const APP_TEXTS: Record<AppId, (locale: Locale) => AppText> = {
  plans: (locale) => ({
    name: tApps(locale, 'plansName'),
    summary: tApps(locale, 'plansSummary'),
    steps: [
      tApps(locale, 'plansStep1'),
      tApps(locale, 'plansStep2'),
      `${tApps(locale, 'plansStep3')} (${quoted(tApps(locale, 'asaasOpen'))})`,
    ],
  }),
  location: (locale) => ({
    name: tLocation(locale, 'name'),
    summary: tLocation(locale, 'summary'),
    steps: [tLocation(locale, 'step1'), tLocation(locale, 'step2'), tLocation(locale, 'step3')],
  }),
  translation: (locale) => ({
    name: tTranslation(locale, 'name'),
    summary: tTranslation(locale, 'summary'),
    steps: [
      tTranslation(locale, 'step1'),
      tTranslation(locale, 'step2'),
      tTranslation(locale, 'step3'),
    ],
  }),
  whatsapp: (locale) => ({
    name: tWhatsapp(locale, 'name'),
    summary: tWhatsapp(locale, 'summary'),
    steps: [tWhatsapp(locale, 'step1'), tWhatsapp(locale, 'step2'), tWhatsapp(locale, 'step3')],
  }),
};

export const appLines = (locale: Locale) =>
  APP_IDS.map((app) => {
    const { name, summary, steps } = APP_TEXTS[app](locale);
    return `${app}, shown as ${quoted(name)}: ${summary} ${steps.join(' ')}`;
  });

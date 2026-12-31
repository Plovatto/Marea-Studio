import { LANGUAGES } from './enums.ts';
import { LIMITS } from './limits.ts';
import { estimatedEntryBytes, fitsLimits, jsonBytes, translationBytes } from './size.ts';
import type { Site } from './site.ts';
import type { Translations } from './translation.ts';
import { collectAllFields, type SourceField } from './translation-fields.ts';
import { syncEntries, type Entries } from './translation-sync.ts';

export type Language = Site['i18n']['main'];

export type Accepted = Partial<Record<Language, Entries>>;

export interface FitJob {
  language: Language;
  fields: readonly SourceField[];
}

const orNothing = (translations: Translations) =>
  Object.keys(translations).length > 0 ? translations : undefined;

export const withTranslations = (site: Site, translations: Translations | undefined): Site => {
  const { customStyles, ...rest } = site;
  return { ...rest, translations, customStyles };
};

const withLanguage = (translations: Translations, language: Language, entries: Entries) => {
  const next: Translations = {};
  for (const key of LANGUAGES) {
    const value = key === language ? entries : translations[key];
    if (value !== undefined && Object.keys(value).length > 0) next[key] = value;
  }
  return next;
};

export function mergeTranslations(site: Site, accepted: Accepted) {
  const app = site.apps.translation;
  const skipped: Language[] = [];
  if (!app?.enabled) return { site, skipped };
  const fields = collectAllFields(site, app.config.doNotTranslate);
  let kept: Translations = {};
  for (const language of app.config.languages) {
    kept = withLanguage(kept, language, syncEntries(fields, site.translations?.[language]));
  }
  for (const language of app.config.languages) {
    const fresh = accepted[language];
    if (fresh === undefined || Object.keys(fresh).length === 0) continue;
    const entries = syncEntries(fields, site.translations?.[language], fresh);
    const candidate = withLanguage(kept, language, entries);
    if (fitsLimits(withTranslations(site, orNothing(candidate)))) kept = candidate;
    else skipped.push(language);
  }
  return { site: withTranslations(site, orNothing(kept)), skipped };
}

function growth(site: Site, job: FitJob) {
  return job.fields.reduce((total, field) => {
    const existing = site.translations?.[job.language]?.[field.id];
    const replaced = existing === undefined ? 0 : jsonBytes(existing) + field.id.length;
    return total + Math.max(0, estimatedEntryBytes(field, job.language) - replaced);
  }, 0);
}

export function fitLanguages(site: Site, jobs: readonly FitJob[], fieldCount: number) {
  if (fieldCount > LIMITS.translationFields) {
    return { fit: [], tooLarge: jobs.map((job) => job.language) };
  }
  let total = jsonBytes(site);
  let own = translationBytes(site);
  const fit: FitJob[] = [];
  const tooLarge: Language[] = [];
  for (const job of jobs) {
    const added = growth(site, job);
    if (total + added > LIMITS.siteBytes || own + added > LIMITS.translationBytes) {
      tooLarge.push(job.language);
    } else {
      fit.push(job);
      total += added;
      own += added;
    }
  }
  return { fit, tooLarge };
}

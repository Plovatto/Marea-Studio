import { translationCredits } from '@marea/ai/browser';
import {
  charsOf,
  collectAllFields,
  collectFields,
  fitLanguages,
  planTranslation,
  sourceHashOf,
  type Language,
  type Site,
  type SourceField,
  type TranslationEntry,
} from '@marea/schema';

interface LanguageEstimate {
  language: Language;
  chars: number;
  credits: number;
  blocked: boolean;
}

export interface LanguageProgress {
  language: Language;
  done: number;
  total: number;
  stale: number;
}

export type FieldState = 'pending' | 'translated' | 'manual' | 'reviewed' | 'stale';

export interface FieldRow {
  id: string;
  source: string;
  kind: SourceField['kind'];
  max: number | undefined;
  entry: TranslationEntry | undefined;
  state: FieldState;
}

const fieldsOf = (site: Site) =>
  collectFields(site, site.apps.translation?.config.doNotTranslate ?? []);

const allFieldsOf = (site: Site) =>
  collectAllFields(site, site.apps.translation?.config.doNotTranslate ?? []);

const targetsOf = (site: Site): readonly Language[] =>
  site.apps.translation?.config.languages ?? [];

export function estimateTranslation(site: Site): LanguageEstimate[] {
  if (!site.apps.translation?.enabled) return [];
  const fields = fieldsOf(site);
  const plans = targetsOf(site).map((language) => ({
    language,
    send: planTranslation(fields, site.translations?.[language]).send,
  }));
  const jobs = plans
    .filter((plan) => plan.send.length > 0)
    .map(({ language, send }) => ({ language, fields: send }));
  const { tooLarge } = fitLanguages(site, jobs, allFieldsOf(site).length);
  return plans.map(({ language, send }) => {
    const blocked = tooLarge.includes(language);
    const chars = blocked ? 0 : charsOf(send);
    return { language, chars, credits: translationCredits(chars), blocked };
  });
}

export const totalOf = (estimates: readonly LanguageEstimate[]) => ({
  chars: estimates.reduce((total, estimate) => total + estimate.chars, 0),
  credits: estimates.reduce((total, estimate) => total + estimate.credits, 0),
});

function stateOf(entry: TranslationEntry | undefined, source: string): FieldState {
  if (entry === undefined) return 'pending';
  const current = entry.sourceHash === sourceHashOf(source);
  if (entry.status === 'stale' || (!current && entry.status !== 'translated')) return 'stale';
  return current ? entry.status : 'pending';
}

export function fieldRows(site: Site, language: Language): FieldRow[] {
  const entries = site.translations?.[language] ?? {};
  return fieldsOf(site).map((field) => {
    const entry = entries[field.id];
    return {
      id: field.id,
      source: field.text,
      kind: field.kind,
      max: field.max,
      entry,
      state: stateOf(entry, field.text),
    };
  });
}

export function languageProgress(site: Site): LanguageProgress[] {
  return targetsOf(site).map((language) => {
    const rows = fieldRows(site, language);
    const pending = rows.filter((row) => row.state === 'pending').length;
    const stale = rows.filter((row) => row.state === 'stale').length;
    return { language, done: rows.length - pending - stale, total: rows.length, stale };
  });
}

import { translationCredits } from '@marea/ai/browser';
import {
  charsOf,
  collectFields,
  planTranslation,
  progressOf,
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
  entry: TranslationEntry | undefined;
  state: FieldState;
}

const fieldsOf = (site: Site) =>
  collectFields(site, site.apps.translation?.config.doNotTranslate ?? []);

const targetsOf = (site: Site): readonly Language[] =>
  site.apps.translation?.config.languages ?? [];

export function estimateTranslation(site: Site): LanguageEstimate[] {
  if (!site.apps.translation?.enabled) return [];
  const fields = fieldsOf(site);
  return targetsOf(site).map((language) => {
    const chars = charsOf(planTranslation(fields, site.translations?.[language]).send);
    return { language, chars, credits: translationCredits(chars) };
  });
}

export const totalOf = (estimates: readonly LanguageEstimate[]) => ({
  chars: estimates.reduce((total, estimate) => total + estimate.chars, 0),
  credits: estimates.reduce((total, estimate) => total + estimate.credits, 0),
});

export function languageProgress(site: Site): LanguageProgress[] {
  const fields = fieldsOf(site);
  return targetsOf(site).map((language) => {
    const entries = site.translations?.[language];
    const { done, total } = progressOf(fields, entries);
    const stale = planTranslation(fields, entries).stale.length;
    return { language, done, total, stale };
  });
}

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
      entry,
      state: stateOf(entry, field.text),
    };
  });
}

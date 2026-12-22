import type { Language, LanguageJob, LanguageResult } from '@marea/ai';
import { assertCanPublish, DbError, readDraft, saveDraft, type Context } from '@marea/db';
import {
  collectFields,
  fitsLimits,
  LIMITS,
  planTranslation,
  progressOf,
  publishedKey,
  syncEntries,
  type Entries,
  type LanguageStatuses,
  type Site,
  type SourceField,
  type Translations,
} from '@marea/schema';
import { z } from 'zod';
import { runTranslation, translationRequestId } from '../ai/translation.server.ts';
import { appEnv } from '../auth/services.server.ts';

export interface TranslationStep {
  site: Site;
  rev: number;
  published: Site;
  languages?: LanguageStatuses;
  conflict: boolean;
}

type Accepted = Partial<Record<Language, Entries>>;

const publishedLanguages = z.looseObject({ translations: z.looseObject({}).optional() });

const withTranslations = (site: Site, translations: Translations | undefined): Site => {
  const { customStyles, ...rest } = site;
  return { ...rest, translations, customStyles };
};

function mergeInto(site: Site, accepted: Accepted): Site {
  const app = site.apps.translation;
  if (!app?.enabled) return site;
  const fields = collectFields(site, app.config.doNotTranslate);
  const next: Translations = {};
  for (const language of app.config.languages) {
    const entries = syncEntries(fields, site.translations?.[language], accepted[language]);
    if (Object.keys(entries).length > 0) next[language] = entries;
  }
  return withTranslations(site, Object.keys(next).length > 0 ? next : undefined);
}

const acceptedOf = (results: readonly LanguageResult[]): Accepted =>
  Object.fromEntries(results.map((result) => [result.language, result.accepted]));

async function persist(
  context: Context,
  siteId: string,
  draft: { site: Site; rev: number },
  accepted: Accepted,
) {
  const next = mergeInto(draft.site, accepted);
  if (!fitsLimits(next))
    return { site: draft.site, rev: draft.rev, conflict: false, tooLarge: true };
  try {
    const saved = await saveDraft(context, siteId, next, draft.rev);
    return { site: next, rev: saved.rev, conflict: false, tooLarge: false };
  } catch (error) {
    if (!(error instanceof DbError && error.code === 'CONFLICT')) throw error;
    const fresh = await readDraft(context, siteId);
    const merged = mergeInto(fresh.site, accepted);
    if (fitsLimits(merged)) await saveDraft(context, siteId, merged, fresh.rev);
    return { site: merged, rev: fresh.rev, conflict: true, tooLarge: false };
  }
}

async function publicLanguagesOf(siteId: string) {
  const stored = await appEnv().BUCKET.get(publishedKey(siteId));
  if (!stored) return [];
  const parsed = publishedLanguages.safeParse(await stored.json().catch(() => null));
  return Object.keys(parsed.data?.translations ?? {});
}

async function statusesOf(
  siteId: string,
  site: Site,
  fields: readonly SourceField[],
  reasons: Partial<Record<Language, string>>,
): Promise<{ languages: LanguageStatuses; complete: Language[] }> {
  const languages = site.apps.translation?.config.languages ?? [];
  const progress = languages.map((language) => ({
    language,
    ...progressOf(fields, site.translations?.[language]),
  }));
  const wasPublic = progress.some((entry) => !entry.complete)
    ? await publicLanguagesOf(siteId)
    : [];
  const statuses: LanguageStatuses = {};
  for (const { language, done, total, complete } of progress) {
    const reason = reasons[language] ?? 'translation.language_incomplete';
    if (complete) statuses[language] = { state: 'public', done, total };
    else {
      const state = wasPublic.includes(language) ? 'offline' : 'pending';
      statuses[language] = { state, reason, done, total };
    }
  }
  return {
    languages: statuses,
    complete: progress.filter((e) => e.complete).map((e) => e.language),
  };
}

const publicOnly = (site: Site, complete: readonly Language[]): Site => {
  const kept: Translations = {};
  for (const language of complete) {
    const entries = site.translations?.[language];
    if (entries) kept[language] = entries;
  }
  return withTranslations(site, Object.keys(kept).length > 0 ? kept : undefined);
};

async function translateJobs(
  context: Context,
  siteId: string,
  draft: { site: Site; rev: number },
  jobs: readonly LanguageJob[],
  fieldCount: number,
) {
  const reasons: Partial<Record<Language, string>> = {};
  if (fieldCount > LIMITS.translationFields) {
    for (const { language } of jobs) reasons[language] = 'draft.too_large';
    return { results: [], reasons };
  }
  if (jobs.length === 0) return { results: [], reasons };
  await assertCanPublish(context, siteId);
  const results = await runTranslation(context, jobs, {
    main: draft.site.i18n.main,
    terms: draft.site.apps.translation?.config.doNotTranslate ?? [],
    requestId: await translationRequestId(siteId, draft.rev),
  });
  for (const { language, error } of results) if (error) reasons[language] = error;
  return { results, reasons };
}

export async function translateForPublish(
  context: Context,
  siteId: string,
  draft: { site: Site; rev: number },
): Promise<TranslationStep> {
  const app = draft.site.apps.translation;
  if (!app?.enabled) {
    const published = draft.site.translations
      ? withTranslations(draft.site, undefined)
      : draft.site;
    return { ...draft, published, conflict: false };
  }
  const { languages, doNotTranslate } = app.config;
  const fields = collectFields(draft.site, doNotTranslate);
  const plans = languages.map((language) => ({
    language,
    plan: planTranslation(fields, draft.site.translations?.[language]),
  }));
  const jobs: LanguageJob[] = plans
    .filter(({ plan }) => plan.send.length > 0)
    .map(({ language, plan }) => ({ language, fields: plan.send }));
  const { results, reasons } = await translateJobs(context, siteId, draft, jobs, fields.length);
  const changed =
    results.some(({ accepted }) => Object.keys(accepted).length > 0) ||
    plans.some(({ plan }) => plan.stale.length > 0 || plan.drop.length > 0);
  const saved = changed
    ? await persist(context, siteId, draft, acceptedOf(results))
    : { site: draft.site, rev: draft.rev, conflict: false, tooLarge: false };
  if (saved.tooLarge) for (const { language } of results) reasons[language] = 'draft.too_large';
  const finalFields = collectFields(saved.site, doNotTranslate);
  const status = await statusesOf(siteId, saved.site, finalFields, reasons);
  return {
    site: saved.site,
    rev: saved.rev,
    published: publicOnly(saved.site, status.complete),
    languages: status.languages,
    conflict: saved.conflict,
  };
}

import { STATISTICS_FLAG, statisticsFlagOf } from '@marea/apps-kit';
import type { LanguageJob, LanguageResult } from '@marea/ai';
import { assertCanPublish, DbError, readDraft, saveDraft, type Context } from '@marea/db';
import {
  collectAllFields,
  collectFields,
  fitLanguages,
  mergeTranslations,
  planTranslation,
  languagePage,
  progressOf,
  publishedKey,
  publishedSite,
  withTranslations,
  type Accepted,
  type Language,
  type LanguageStatuses,
  type Site,
  type SourceField,
} from '@marea/schema';
import { runTranslation, translationRequestId } from '../ai/translation.server.ts';
import { appEnv } from '../auth/services.server.ts';

const PERSIST_ATTEMPTS = 3;

export interface TranslationStep {
  site: Site;
  rev: number;
  published: Site;
  complete: readonly Language[];
  languages?: LanguageStatuses;
  conflict: boolean;
}

type Reasons = Partial<Record<Language, string>>;

const acceptedOf = (results: readonly LanguageResult[]): Accepted =>
  Object.fromEntries(results.map((result) => [result.language, result.accepted]));

async function persist(
  context: Context,
  siteId: string,
  draft: { site: Site; rev: number },
  accepted: Accepted,
) {
  let base = draft;
  for (let attempt = 1; ; attempt += 1) {
    const merged = mergeTranslations(base.site, accepted);
    try {
      const saved = await saveDraft(context, siteId, merged.site, base.rev);
      return {
        site: merged.site,
        rev: saved.rev,
        conflict: base !== draft,
        skipped: merged.skipped,
      };
    } catch (error) {
      const conflict = error instanceof DbError && error.code === 'CONFLICT';
      if (!conflict || attempt >= PERSIST_ATTEMPTS) throw error;
      base = await readDraft(context, siteId);
    }
  }
}

const listed = (value: string | undefined) => (value ?? '').split(',').filter(Boolean);

async function previouslyPublic(siteId: string) {
  const stored = await appEnv().BUCKET.head(publishedKey(siteId));
  return [...listed(stored?.customMetadata?.public), ...listed(stored?.customMetadata?.offline)];
}

export function pageMetadata(site: Site, statuses: LanguageStatuses | undefined) {
  const named = (state: string) =>
    Object.entries(statuses ?? {})
      .filter(([, status]) => status.state === state)
      .map(([language]) => language)
      .join(',');
  return {
    ...(statuses
      ? {
          public: named('public'),
          offline: named('offline'),
          main: site.i18n.main,
          switcher: site.apps.translation?.config.switcher ?? 'top',
        }
      : {}),
    ...(site.meta.noindex ? { noindex: '1' } : {}),
    [STATISTICS_FLAG]: statisticsFlagOf(site),
  };
}

async function statusesOf(
  siteId: string,
  site: Site,
  fields: readonly SourceField[],
  reasons: Reasons,
) {
  const languages = site.apps.translation?.config.languages ?? [];
  const progress = languages.map((language) => ({
    language,
    ...progressOf(fields, site.translations?.[language]),
  }));
  const before = progress.some((entry) => !entry.complete) ? await previouslyPublic(siteId) : [];
  const statuses: LanguageStatuses = {};
  for (const { language, done, total, complete } of progress) {
    const reason = reasons[language] ?? 'translation.language_incomplete';
    if (complete) statuses[language] = { state: 'public', done, total };
    else {
      const state = before.includes(language) ? 'offline' : 'pending';
      statuses[language] = { state, reason, done, total };
    }
  }
  return {
    languages: statuses,
    complete: progress.filter((entry) => entry.complete).map((entry) => entry.language),
  };
}

export function pagesOf(site: Site, complete: readonly Language[]) {
  const fields = collectFields(site, site.apps.translation?.config.doNotTranslate ?? []);
  return Object.fromEntries(
    complete.map((language) => [
      language,
      JSON.stringify(publishedSite(languagePage(site, language, fields))),
    ]),
  );
}

async function translateJobs(
  context: Context,
  siteId: string,
  draft: { site: Site; rev: number },
  jobs: readonly LanguageJob[],
  fieldCount: number,
) {
  const reasons: Reasons = {};
  const { fit, tooLarge } = fitLanguages(draft.site, jobs, fieldCount);
  for (const language of tooLarge) reasons[language] = 'draft.too_large';
  if (fit.length === 0) return { results: [], reasons, checked: false };
  await assertCanPublish(context, siteId);
  const results = await runTranslation(context, fit, {
    main: draft.site.i18n.main,
    terms: draft.site.apps.translation?.config.doNotTranslate ?? [],
    requestId: await translationRequestId(siteId, draft.rev),
  });
  for (const { language, error } of results) if (error) reasons[language] = error;
  return { results, reasons, checked: true };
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
    return { ...draft, published, complete: [], conflict: false };
  }
  const { languages, doNotTranslate } = app.config;
  const fields = collectFields(draft.site, doNotTranslate);
  const stored = collectAllFields(draft.site, doNotTranslate);
  const plans = languages.map((language) => ({
    language,
    plan: planTranslation(fields, draft.site.translations?.[language], stored),
  }));
  const jobs: LanguageJob[] = plans
    .filter(({ plan }) => plan.send.length > 0)
    .map(({ language, plan }) => ({ language, fields: plan.send }));
  const { results, reasons, checked } = await translateJobs(
    context,
    siteId,
    draft,
    jobs,
    stored.length,
  );
  const changed =
    results.some(({ accepted }) => Object.keys(accepted).length > 0) ||
    plans.some(({ plan }) => plan.stale.length > 0 || plan.drop.length > 0);
  if (changed && !checked) await assertCanPublish(context, siteId);
  const saved = changed
    ? await persist(context, siteId, draft, acceptedOf(results))
    : { site: draft.site, rev: draft.rev, conflict: false, skipped: [] };
  for (const language of saved.skipped) reasons[language] = 'draft.too_large';
  const status = await statusesOf(
    siteId,
    saved.site,
    collectFields(saved.site, doNotTranslate),
    reasons,
  );
  return {
    site: saved.site,
    rev: saved.rev,
    published: withTranslations(saved.site, undefined),
    complete: status.complete,
    languages: status.languages,
    conflict: saved.conflict,
  };
}

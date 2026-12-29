import {
  assertSiteActive,
  DbError,
  findLiveVersion,
  markVersionLive,
  PUBLISH_DAILY_LIMIT,
  readDraft,
  reserveVersion,
  revSchema,
  type Context,
} from '@marea/db';
import type { ErrorCode } from '@marea/i18n';
import { logFailure, sha256Hex } from '@marea/worker-kit';
import {
  fontsMissingGlyphs,
  hasVisibleSection,
  LANGUAGES,
  ownsImageKeys,
  publishedKey,
  publishedLanguageKey,
  publishedLanguageKeys,
  publishedSite,
  SITE_VERSION,
  type Site,
} from '@marea/schema';
import { z } from 'zod';
import { appEnv } from '../auth/services.server.ts';
import type { Publication } from '../features/editor/index.ts';
import { contextFor } from './context.server.ts';
import { parseSiteRequest, refuse } from './json.server.ts';
import { discardWhenGone } from './storage.server.ts';
import {
  pageMetadata,
  pagesOf,
  translateForPublish,
  type TranslationStep,
} from './translate.server.ts';

const KEPT_VERSIONS = 20;
const MAX_PUBLISH_BYTES = 100;

const body = z.strictObject({ rev: revSchema });

const DB_ERRORS: Partial<Record<DbError['code'], [number, ErrorCode, Record<string, number>?]>> = {
  NOT_FOUND: [404, 'site.not_found'],
  SITE_SUSPENDED: [403, 'site.suspended'],
  CONFLICT: [409, 'draft.conflict'],
  FOREIGN_IMAGE: [400, 'request.invalid'],
  PUBLISH_TOO_SOON: [429, 'publish.too_soon'],
  PUBLISH_DAILY_LIMIT: [429, 'publish.daily_limit', { max: PUBLISH_DAILY_LIMIT }],
};

const versionKey = (siteId: string, version: number) =>
  `sites/${siteId}/v${String(version)}/site.json`;

const EARLIER_VERSIONS = [5, 4, 3, 2, 1] as const;

const versionMark = (version: number) => `"schemaVersion":${String(version)}`;

interface LiveVersion {
  draftRev: number;
  contentHash: string;
}

type Standing = { live: true } | { live: false; hash: string };

async function matchesEarlier(text: string, contentHash: string) {
  for (const version of EARLIER_VERSIONS) {
    const earlier = text.replace(versionMark(SITE_VERSION), versionMark(version));
    if ((await sha256Hex(earlier)) === contentHash) return true;
  }
  return false;
}

async function standingOf(
  live: LiveVersion | undefined,
  draft: { site: Site; rev: number },
): Promise<Standing> {
  if (live?.draftRev === draft.rev) return { live: true };
  const text = JSON.stringify(draft.site);
  const hash = await sha256Hex(text);
  if (live && (hash === live.contentHash || (await matchesEarlier(text, live.contentHash)))) {
    return { live: true };
  }
  return { live: false, hash };
}

export async function publicationOf(
  live: LiveVersion | undefined,
  draft: { site: Site; rev: number },
): Promise<Publication> {
  if (!live) return 'never';
  return (await standingOf(live, draft)).live ? 'published' : 'changed';
}

async function removeOldVersion(siteId: string, version: number) {
  if (version <= KEPT_VERSIONS) return;
  try {
    await appEnv().BUCKET.delete(versionKey(siteId, version - KEPT_VERSIONS));
  } catch (error) {
    logFailure('old version cleanup failed', error, siteId);
  }
}

const storeOptions = ({ site, languages }: TranslationStep) => ({
  httpMetadata: { contentType: 'application/json' },
  customMetadata: pageMetadata(site, languages),
});

const pageKeys = (siteId: string, step: TranslationStep) =>
  publishedLanguageKeys(siteId, step.complete);

async function storePages(siteId: string, step: TranslationStep) {
  const { BUCKET } = appEnv();
  const options = { httpMetadata: { contentType: 'application/json' } };
  await Promise.all(
    Object.entries(pagesOf(step.site, step.complete)).map(([language, page]) =>
      BUCKET.put(publishedLanguageKey(siteId, language), page, options),
    ),
  );
}

async function pruneLanguages(siteId: string, step: TranslationStep) {
  const gone = LANGUAGES.filter((language) => !step.complete.includes(language));
  try {
    await appEnv().BUCKET.delete(publishedLanguageKeys(siteId, gone));
  } catch (error) {
    logFailure('language cleanup failed', error, siteId);
  }
}

async function needsRestore(siteId: string, step: TranslationStep) {
  const { BUCKET } = appEnv();
  const published = await BUCKET.head(publishedKey(siteId));
  if (!published) return true;
  const found = published.customMetadata ?? {};
  const expected = pageMetadata(step.site, step.languages);
  if (Object.entries(expected).some(([name, value]) => (found[name] ?? '') !== value)) return true;
  if (!('noindex' in expected) && (found.noindex ?? '') !== '') return true;
  const stored = await Promise.all(
    step.complete.map((language) => BUCKET.head(publishedLanguageKey(siteId, language))),
  );
  return stored.includes(null);
}

async function upload(siteId: string, version: number, json: string, step: TranslationStep) {
  const { BUCKET } = appEnv();
  const options = storeOptions(step);
  await storePages(siteId, step);
  await BUCKET.put(versionKey(siteId, version), json, options);
  await BUCKET.put(publishedKey(siteId), json, options);
  await pruneLanguages(siteId, step);
}

async function stillLive(context: Context, siteId: string) {
  if (!(await findLiveVersion(context, siteId))) throw new DbError('NOT_FOUND');
}

async function publish(context: Context, siteId: string, rev: number) {
  await assertSiteActive(context, siteId);
  const draft = await readDraft(context, siteId);
  if (draft.rev !== rev) return refuse(409, 'draft.conflict');
  if (!ownsImageKeys(draft.site, siteId)) throw new DbError('FOREIGN_IMAGE');
  if (!hasVisibleSection(draft.site)) return refuse(422, 'publish.no_visible_section');
  if (fontsMissingGlyphs(draft.site).length > 0) {
    return refuse(422, 'publish.font_missing_glyphs');
  }
  const step = await translateForPublish(context, siteId, draft);
  if (step.conflict) return refuse(409, 'draft.conflict');
  const json = JSON.stringify(publishedSite(step.published));
  const standing = await standingOf(await findLiveVersion(context, siteId), step);
  if (standing.live) {
    if (await needsRestore(siteId, step)) {
      await storePages(siteId, step);
      await appEnv().BUCKET.put(publishedKey(siteId), json, storeOptions(step));
      await pruneLanguages(siteId, step);
      await discardWhenGone([publishedKey(siteId), ...pageKeys(siteId, step)], () =>
        stillLive(context, siteId),
      );
    }
  } else {
    const { version } = await reserveVersion(context, siteId, step.rev, standing.hash);
    await upload(siteId, version, json, step);
    const keys = [versionKey(siteId, version), publishedKey(siteId), ...pageKeys(siteId, step)];
    await discardWhenGone(keys, () => markVersionLive(context, siteId, version));
    await removeOldVersion(siteId, version);
  }
  return Response.json(
    step.languages
      ? {
          published: true,
          rev: step.rev,
          languages: step.languages,
          translations: step.site.translations,
        }
      : { published: true },
  );
}

export async function publishFromRequest(
  request: Request,
  userId: string,
  rawSiteId: string | undefined,
) {
  const input = await parseSiteRequest(request, rawSiteId, body, MAX_PUBLISH_BYTES);
  if (input instanceof Response) return input;
  try {
    return await publish(contextFor(userId), input.siteId, input.data.rev);
  } catch (error) {
    const known = error instanceof DbError ? DB_ERRORS[error.code] : undefined;
    if (known) return refuse(...known);
    logFailure('publish failed', error, input.siteId);
    return refuse(500, 'error.unexpected');
  }
}

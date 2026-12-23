import {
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
import { sha256Hex } from '@marea/worker-kit';
import {
  fontsMissingGlyphs,
  hasVisibleSection,
  LANGUAGES,
  ownsImageKeys,
  publishedKey,
  publishedLanguageKey,
  publishedLanguageKeys,
  type Site,
} from '@marea/schema';
import { z } from 'zod';
import { appEnv } from '../auth/services.server.ts';
import type { Publication } from '../features/editor/index.ts';
import { contextFor } from './context.server.ts';
import { parseSiteRequest, refuse } from './json.server.ts';
import { discardWhenGone } from './storage.server.ts';
import { languageMetadata, translateForPublish, type TranslationStep } from './translate.server.ts';

const KEPT_VERSIONS = 20;
const MAX_PUBLISH_BYTES = 100;

const body = z.strictObject({ rev: revSchema });

const DB_ERRORS: Partial<Record<DbError['code'], [number, ErrorCode, Record<string, number>?]>> = {
  NOT_FOUND: [404, 'site.not_found'],
  CONFLICT: [409, 'draft.conflict'],
  FOREIGN_IMAGE: [400, 'request.invalid'],
  PUBLISH_TOO_SOON: [429, 'publish.too_soon'],
  PUBLISH_DAILY_LIMIT: [429, 'publish.daily_limit', { max: PUBLISH_DAILY_LIMIT }],
};

const versionKey = (siteId: string, version: number) =>
  `sites/${siteId}/v${String(version)}/site.json`;

export async function publicationOf(
  context: Context,
  siteId: string,
  site: Site,
): Promise<Publication> {
  const live = await findLiveVersion(context, siteId);
  if (!live) return 'never';
  return live.contentHash === (await sha256Hex(JSON.stringify(site))) ? 'published' : 'changed';
}

async function removeOldVersion(siteId: string, version: number) {
  if (version <= KEPT_VERSIONS) return;
  try {
    await appEnv().BUCKET.delete(versionKey(siteId, version - KEPT_VERSIONS));
  } catch {
    console.error('old version cleanup failed');
  }
}

const storeOptions = ({ site, languages }: TranslationStep) => ({
  httpMetadata: { contentType: 'application/json' },
  customMetadata: languageMetadata(site, languages),
});

const pageKeys = (siteId: string, pages: TranslationStep['pages']) =>
  publishedLanguageKeys(siteId, Object.keys(pages));

async function storeLanguages(siteId: string, pages: TranslationStep['pages']) {
  const { BUCKET } = appEnv();
  const options = { httpMetadata: { contentType: 'application/json' } };
  await Promise.all(
    Object.entries(pages).map(([language, page]) =>
      BUCKET.put(publishedLanguageKey(siteId, language), page, options),
    ),
  );
  const gone = LANGUAGES.filter((language) => pages[language] === undefined);
  try {
    await BUCKET.delete(publishedLanguageKeys(siteId, gone));
  } catch {
    console.error('language cleanup failed');
  }
}

async function upload(siteId: string, version: number, json: string, step: TranslationStep) {
  const { BUCKET } = appEnv();
  const options = storeOptions(step);
  await storeLanguages(siteId, step.pages);
  await BUCKET.put(versionKey(siteId, version), json, options);
  await BUCKET.put(publishedKey(siteId), json, options);
}

async function stillLive(context: Context, siteId: string) {
  if (!(await findLiveVersion(context, siteId))) throw new DbError('NOT_FOUND');
}

async function publish(context: Context, siteId: string, rev: number) {
  const draft = await readDraft(context, siteId);
  if (draft.rev !== rev) return refuse(409, 'draft.conflict');
  if (!ownsImageKeys(draft.site, siteId)) throw new DbError('FOREIGN_IMAGE');
  if (!hasVisibleSection(draft.site)) return refuse(422, 'publish.no_visible_section');
  if (fontsMissingGlyphs(draft.site).length > 0) {
    return refuse(422, 'publish.font_missing_glyphs');
  }
  const step = await translateForPublish(context, siteId, draft);
  if (step.conflict) return refuse(409, 'draft.conflict');
  const json = JSON.stringify(step.published);
  const hash = await sha256Hex(step.published === step.site ? json : JSON.stringify(step.site));
  const live = await findLiveVersion(context, siteId);
  if (live?.contentHash === hash) {
    const { BUCKET } = appEnv();
    if (!(await BUCKET.head(publishedKey(siteId)))) {
      await storeLanguages(siteId, step.pages);
      await BUCKET.put(publishedKey(siteId), json, storeOptions(step));
      await discardWhenGone([publishedKey(siteId), ...pageKeys(siteId, step.pages)], () =>
        stillLive(context, siteId),
      );
    }
  } else {
    const { version } = await reserveVersion(context, siteId, step.rev, hash);
    await upload(siteId, version, json, step);
    const keys = [
      versionKey(siteId, version),
      publishedKey(siteId),
      ...pageKeys(siteId, step.pages),
    ];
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
    console.error('publish failed');
    return refuse(500, 'error.unexpected');
  }
}

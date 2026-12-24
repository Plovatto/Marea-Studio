import { createPage, descriptionSchema, DESCRIPTION_MAX, DESCRIPTION_MIN } from '@marea/ai';
import { DbError, getSite, readDraft, requestIdSchema, savePageRun } from '@marea/db';
import type { Site } from '@marea/schema';
import { z } from 'zod';
import { createSection, newSectionId } from '../lib/sections.ts';
import { contextFor } from '../sites/context.server.ts';
import { defaultSite } from '../sites/default-site.ts';
import { orNotFound, ownedSiteId, parseSiteRequest } from '../sites/json.server.ts';
import { aiStatus } from './credits.server.ts';
import {
  modelAccess,
  runAiTask,
  type AiRun,
  type GeminiKey,
  type OwnedDraft,
} from './run.server.ts';

const MAX_BODY_BYTES = 8 * 1024;

const startSchema = z.strictObject({
  requestId: requestIdSchema,
  description: descriptionSchema,
  replace: z.literal(true).optional(),
});

const created = (siteId: string) => Response.json({ siteId });

const isStarterPage = (name: string, site: Site) =>
  JSON.stringify(site) === JSON.stringify(defaultSite(name, site.i18n.main));

export function loadStart(userId: string, rawSiteId: string | undefined) {
  const siteId = ownedSiteId(rawSiteId);
  return orNotFound(async () => {
    const context = contextFor(userId);
    const { id, name, slug } = await getSite(context, siteId);
    const { site } = await readDraft(context, siteId);
    const ai = await aiStatus(userId);
    return {
      id,
      name,
      slug,
      descriptionMin: DESCRIPTION_MIN,
      descriptionMax: DESCRIPTION_MAX,
      needsConfirm: !isStarterPage(name, site),
      ...ai,
    };
  });
}

async function build(siteId: string, draft: OwnedDraft, description: string, key: GeminiKey) {
  const locale = draft.site.i18n.main;
  try {
    return await createPage({
      base: defaultSite(draft.name, locale),
      description,
      ...modelAccess(key),
      ctx: {
        siteId,
        newId: newSectionId,
        sectionDefaults: (type) => createSection(type, newSectionId(), locale),
      },
    });
  } catch {
    console.error('page creation failed');
    return { ok: false, error: 'error.unexpected' } as const;
  }
}

async function save(run: AiRun, siteId: string, site: Site, rev: number) {
  try {
    const saved = await savePageRun(run.context, { requestId: run.requestId, siteId, site, rev });
    if (saved === 'saved') return created(siteId);
    return await (saved === 'stale' ? run.fail('ai.stale') : run.replay());
  } catch (error) {
    const foreign = error instanceof DbError && error.code === 'FOREIGN_IMAGE';
    if (!foreign) console.error('page creation save failed');
    return run.fail(foreign ? 'ai.answer_invalid' : 'error.unexpected');
  }
}

export async function startFromRequest(
  request: Request,
  userId: string,
  rawSiteId: string | undefined,
) {
  const parsed = await parseSiteRequest(request, rawSiteId, startSchema, MAX_BODY_BYTES);
  if (parsed instanceof Response) return parsed;
  const { siteId, data } = parsed;
  return runAiTask(userId, {
    action: 'create_page',
    requestId: data.requestId,
    siteId,
    done: (earlier) => created(earlier.siteId),
    refusal: (draft) =>
      data.replace || isStarterPage(draft.name, draft.site) ? undefined : 'ai.replace_confirm',
    execute: async (run, draft, key) => {
      const page = await build(siteId, draft, data.description, key);
      if (!page.ok) return run.fail(page.error);
      return save(run, siteId, page.site, draft.rev);
    },
  });
}

import { ownsImageKeys, type Site } from '@marea/schema';
import { migrate } from '@marea/schema/migrations';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { inOwnedSite, type Context, type SiteScope } from '../context.ts';
import { DbError } from '../errors.ts';
import { siteIdSchema } from '../ids.ts';
import { siteDrafts } from '../schema/index.ts';

export const revSchema = z.int().min(1);

const ownedDraft = (context: Context, siteId: string) =>
  inOwnedSite(context, siteId, siteDrafts.siteId);

export async function findDraft(context: Context, siteId: string) {
  const draft = await context.db.select().from(siteDrafts).where(ownedDraft(context, siteId)).get();
  if (!draft) throw new DbError('NOT_FOUND');
  return draft;
}

export async function readDraft(context: Context, siteId: string) {
  const draft = await findDraft(context, siteId);
  return { site: migrate(JSON.parse(draft.json)), rev: draft.rev, updatedAt: draft.updatedAt };
}

export async function readDraftForPanel(scope: SiteScope, siteId: string): Promise<unknown> {
  const row = await scope.db
    .select({ json: siteDrafts.json })
    .from(siteDrafts)
    .where(eq(siteDrafts.siteId, siteIdSchema.parse(siteId)))
    .get();
  return row ? (JSON.parse(row.json) as unknown) : undefined;
}

export function draftJson(site: Site, siteId: string) {
  const valid = migrate(site);
  if (!ownsImageKeys(valid, siteId)) throw new DbError('FOREIGN_IMAGE');
  return JSON.stringify(valid);
}

export async function saveDraft(context: Context, siteId: string, site: Site, rev: number) {
  const expected = revSchema.parse(rev);
  const json = draftJson(site, siteId);
  const result = await context.db
    .update(siteDrafts)
    .set({ json, rev: sql`${siteDrafts.rev} + 1`, updatedAt: context.now() })
    .where(and(ownedDraft(context, siteId), eq(siteDrafts.rev, expected)))
    .run();
  if (result.meta.changes > 0) return { rev: expected + 1 };
  const current = await findDraft(context, siteId);
  if (current.rev === expected + 1 && current.json === json) return { rev: current.rev };
  throw new DbError('CONFLICT', { currentRev: current.rev });
}

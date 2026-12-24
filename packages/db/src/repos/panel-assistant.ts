import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { batch, type SiteScope } from '../context.ts';
import { siteIdSchema } from '../ids.ts';
import { organization, sites } from '../schema/index.ts';

const userIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

const NOTICE_PREFIX = 'panelAssistantNotice:';

const noticesSchema = z.record(z.string(), z.unknown());

const safeJson = (text: string | null): unknown => {
  try {
    return text === null ? null : JSON.parse(text);
  } catch {
    return null;
  }
};

export async function readSiteOwnerId(scope: SiteScope, siteId: string) {
  const row = await scope.db
    .select({ ownerUserId: sites.ownerUserId })
    .from(sites)
    .where(eq(sites.id, siteIdSchema.parse(siteId)))
    .get();
  return row?.ownerUserId;
}

export async function hasAcceptedAssistantNotice(scope: SiteScope, siteId: string, userId: string) {
  const user = userIdSchema.safeParse(userId);
  if (!user.success) return false;
  const row = await scope.db
    .select({ metadata: organization.metadata })
    .from(organization)
    .where(eq(organization.id, siteIdSchema.parse(siteId)))
    .get();
  const stored = noticesSchema.safeParse(safeJson(row?.metadata ?? null));
  return stored.success && typeof stored.data[`${NOTICE_PREFIX}${user.data}`] === 'number';
}

const ownedObject = sql`case
  when metadata is null or not json_valid(metadata) then '{}'
  when json_type(metadata) = 'object' then metadata
  else '{}' end`;

export async function acceptAssistantNotice(scope: SiteScope, siteId: string, userId: string) {
  const site = siteIdSchema.parse(siteId);
  const user = userIdSchema.parse(userId);
  const path = `$."${NOTICE_PREFIX}${user}"`;
  const now = scope.now();
  const [updated] = await batch(scope, [
    sql`update organization
      set metadata = json_set(${ownedObject}, ${path},
        coalesce(json_extract(${ownedObject}, ${path}), ${now}))
      where id = ${site}
        and exists (select 1 from member where organization_id = ${site} and user_id = ${user})`,
  ]);
  return (updated?.meta.changes ?? 0) > 0;
}

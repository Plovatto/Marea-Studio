import { ensureSiteOrganization, listMemberships, readMembership } from '@marea/db';
import { appEnv } from '../auth/services.server.ts';
import { contextFor } from '../sites/context.server.ts';
import { orNotFound, ownedSiteId } from '../sites/json.server.ts';

export async function panelsOf(userId: string) {
  const memberships = await listMemberships(appEnv().DB, userId);
  return memberships.filter((entry) => entry.role !== 'owner');
}

export async function panelOf(userId: string, rawSiteId: string | undefined) {
  const siteId = ownedSiteId(rawSiteId);
  const { DB } = appEnv();
  const membership =
    (await readMembership(DB, siteId, userId)) ??
    (await orNotFound(async () => {
      await ensureSiteOrganization(contextFor(userId), siteId);
      return readMembership(DB, siteId, userId);
    }));
  if (!membership) throw new Response(null, { status: 404 });
  return { siteId, name: membership.name, role: membership.role };
}

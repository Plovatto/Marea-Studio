import { listMemberships, readMembership } from '@marea/db';
import { appEnv } from '../auth/services.server.ts';
import { ownedSiteId } from '../sites/json.server.ts';

export async function panelsOf(userId: string) {
  const memberships = await listMemberships(appEnv().DB, userId);
  return memberships.filter((entry) => entry.role !== 'owner');
}

export async function panelOf(userId: string, rawSiteId: string | undefined) {
  const siteId = ownedSiteId(rawSiteId);
  const membership = await readMembership(appEnv().DB, siteId, userId);
  if (!membership) throw new Response(null, { status: 404 });
  return { siteId, name: membership.name, role: membership.role };
}

import { visibleModules, type PanelModuleId } from '@marea/apps-kit';
import { ensureSiteOrganization, listMemberships, readMembership } from '@marea/db';
import { publishedKey } from '@marea/schema';
import { appEnv } from '../auth/services.server.ts';
import { contextFor } from '../sites/context.server.ts';
import { orNotFound, ownedSiteId } from '../sites/json.server.ts';

export async function panelsOf(userId: string) {
  const memberships = await listMemberships(appEnv().DB, userId);
  return memberships.filter((entry) => entry.role !== 'owner');
}

export const readPublished = async (siteId: string) =>
  (await appEnv().BUCKET.get(publishedKey(siteId)))?.json().catch(() => null);

export async function openPanel(
  userId: string,
  rawSiteId: string | undefined,
  required?: PanelModuleId,
) {
  const siteId = ownedSiteId(rawSiteId);
  const { DB } = appEnv();
  const membership =
    (await readMembership(DB, siteId, userId)) ??
    (await orNotFound(async () => {
      await ensureSiteOrganization(contextFor(userId), siteId);
      return readMembership(DB, siteId, userId);
    }));
  if (!membership) throw new Response(null, { status: 404 });
  const published = await readPublished(siteId);
  const modules = visibleModules(published, membership.role);
  if (required && !modules.includes(required)) throw new Response(null, { status: 404 });
  return { panel: { siteId, name: membership.name, role: membership.role, modules }, published };
}

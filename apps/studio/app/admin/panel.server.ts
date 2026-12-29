import { PANEL_MODULE_IDS, visibleModules, type PanelModuleId } from '@marea/apps-kit';
import {
  ensureSiteOrganization,
  hasBookings,
  hasFormMessages,
  hasLiveSubscribers,
  hasMailingContacts,
  hasSiteStats,
  hasTestimonials,
  listMemberships,
  openSiteScope,
  readMembership,
} from '@marea/db';
import { publishedKey } from '@marea/schema';
import { logFailure } from '@marea/worker-kit';
import { appEnv } from '../auth/services.server.ts';
import { contextFor } from '../sites/context.server.ts';
import { orNotFound, ownedSiteId } from '../sites/json.server.ts';

export const scopeOf = () => openSiteScope({ d1: appEnv().DB, now: Date.now });

const HOLDS_LIVE_DATA = {
  plans: (siteId) => hasLiveSubscribers(scopeOf(), siteId),
  contact: (siteId) => hasFormMessages(scopeOf(), siteId),
  mailing: (siteId) => hasMailingContacts(scopeOf(), siteId),
  testimonials: (siteId) => hasTestimonials(scopeOf(), siteId),
  booking: (siteId) => hasBookings(scopeOf(), siteId),
  statistics: (siteId) => hasSiteStats(scopeOf(), siteId),
} as const satisfies Record<PanelModuleId, (siteId: string) => Promise<boolean>>;

export async function panelsOf(userId: string) {
  const memberships = await listMemberships(appEnv().DB, userId);
  return memberships.filter((entry) => entry.role !== 'owner');
}

async function readPublished(siteId: string): Promise<unknown> {
  try {
    const object = await appEnv().BUCKET.get(publishedKey(siteId));
    return object ? await object.json() : null;
  } catch (error) {
    logFailure('published copy unreadable', error, siteId);
    return null;
  }
}

async function modulesWithLiveData(siteId: string, role: string, published: unknown) {
  const shown = visibleModules(published, role);
  const hidden = PANEL_MODULE_IDS.filter((id) => !shown.includes(id));
  const live = await Promise.all(hidden.map((id) => HOLDS_LIVE_DATA[id](siteId)));
  const kept = hidden.filter((_id, index) => live[index]);
  return kept.length > 0 ? visibleModules(published, role, kept) : shown;
}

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
  const modules = await modulesWithLiveData(siteId, membership.role, published);
  if (required && !modules.includes(required)) throw new Response(null, { status: 404 });
  return { panel: { siteId, name: membership.name, role: membership.role, modules }, published };
}

export async function moduleStaysOpen(
  userId: string,
  rawSiteId: string | undefined,
  module: PanelModuleId,
) {
  try {
    await openPanel(userId, rawSiteId, module);
    return true;
  } catch (error) {
    if (error instanceof Response && error.status === 404) return false;
    throw error;
  }
}

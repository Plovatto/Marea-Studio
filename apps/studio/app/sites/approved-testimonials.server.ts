import { findDraft, listApprovedTestimonials, openSiteScope } from '@marea/db';
import { appEnv } from '../auth/services.server.ts';
import { contextFor } from './context.server.ts';
import { orNotFound, ownedSiteId } from './json.server.ts';

export async function approvedTestimonialsOf(
  userId: string,
  rawSiteId: string | undefined,
  alreadyAdded: readonly string[],
) {
  const siteId = ownedSiteId(rawSiteId);
  await orNotFound(() => findDraft(contextFor(userId), siteId));
  const scope = openSiteScope({ d1: appEnv().DB, now: Date.now });
  const { testimonials, more } = await listApprovedTestimonials(scope, siteId, alreadyAdded);
  return {
    more,
    testimonials: testimonials.map(({ id, author, role, text, showName }) => ({
      id,
      author,
      role,
      text,
      showName,
    })),
  };
}

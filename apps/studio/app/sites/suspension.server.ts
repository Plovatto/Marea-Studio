import { assertNotSuspended, DbError, getSite } from '@marea/db';
import { contextFor } from './context.server.ts';
import { refuse } from '../lib/responses.server.ts';

export async function refusalWhenSuspended(userId: string, siteId: string) {
  try {
    assertNotSuspended(await getSite(contextFor(userId), siteId));
    return undefined;
  } catch (error) {
    if (error instanceof DbError && error.code === 'NOT_FOUND')
      return refuse(404, 'site.not_found');
    if (error instanceof DbError && error.code === 'SITE_SUSPENDED') {
      return refuse(403, 'site.suspended');
    }
    throw error;
  }
}

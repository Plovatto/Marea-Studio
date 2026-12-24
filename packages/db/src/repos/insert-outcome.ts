import type { SQL } from 'drizzle-orm';
import { batch, type SiteScope } from '../context.ts';
import { DbError, isMissingSite } from '../errors.ts';

export type InsertOutcome = 'stored' | 'repeated' | 'full';

export async function insertOnce(
  scope: SiteScope,
  insert: SQL,
  present: SQL,
): Promise<InsertOutcome> {
  try {
    const [inserted, found] = await batch(scope, [insert, present]);
    if ((inserted?.meta.changes ?? 0) > 0) return 'stored';
    return (found?.results.length ?? 0) > 0 ? 'repeated' : 'full';
  } catch (error) {
    if (isMissingSite(error)) throw new DbError('NOT_FOUND');
    throw error;
  }
}

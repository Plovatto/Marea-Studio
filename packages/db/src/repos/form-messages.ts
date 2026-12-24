import { contactMessageBytes, contactRequestSchema, LIMITS } from '@marea/schema';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { batch, type SiteScope } from '../context.ts';
import { DbError, isMissingSite } from '../errors.ts';
import { siteIdSchema, uuidv7, uuidv7Floor } from '../ids.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

const MAX_PURGE_BATCH = 500;

const newMessageSchema = z.strictObject({
  requestId: contactRequestSchema.shape.requestId,
  answers: z
    .string()
    .min(2)
    .refine((text) => contactMessageBytes(text) <= LIMITS.contactMessageBytes),
});

type StoreOutcome = 'stored' | 'repeated' | 'full';

export async function storeFormMessage(
  scope: SiteScope,
  siteId: string,
  input: z.input<typeof newMessageSchema>,
): Promise<StoreOutcome> {
  const site = siteIdSchema.parse(siteId);
  const { requestId, answers } = newMessageSchema.parse(input);
  const now = scope.now();
  const insert = sql`insert into form_messages
      (id, site_id, request_id, status, answers, size, created_at, updated_at)
    select ${uuidv7(now)}, ${site}, ${requestId}, 'new', ${answers}, ${contactMessageBytes(answers)}, ${now}, ${now}
    where not exists (
      select 1 from form_messages where site_id = ${site} and request_id = ${requestId}
    ) and (select count(*) from form_messages where site_id = ${site}) < ${LIMITS.contactInbox}`;
  const present = sql`select 1 as present from form_messages
    where site_id = ${site} and request_id = ${requestId}`;
  try {
    const [inserted, found] = await batch(scope, [insert, present]);
    if ((inserted?.meta.changes ?? 0) > 0) return 'stored';
    return (found?.results.length ?? 0) > 0 ? 'repeated' : 'full';
  } catch (error) {
    if (isMissingSite(error)) throw new DbError('NOT_FOUND');
    throw error;
  }
}

export async function purgeFormMessages(
  d1: D1Database,
  input: { now: number; size: number },
): Promise<number> {
  const size = z.int().min(1).max(MAX_PURGE_BATCH).parse(input.size);
  const before = uuidv7Floor(input.now - LIMITS.contactRetentionDays * DAY_MS);
  const [result] = await batch({ d1 }, [
    sql`delete from form_messages where id in (
      select id from form_messages where id < ${before} order by id limit ${size}
    )`,
  ]);
  return result?.meta.changes ?? 0;
}

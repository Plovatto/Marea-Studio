import { contactMessageBytes, contactRequestSchema, LIMITS } from '@marea/schema';
import { and, count, desc, eq, inArray, lt, sql } from 'drizzle-orm';
import { z } from 'zod';
import { batch, type SiteScope } from '../context.ts';
import { DbError, isMissingSite } from '../errors.ts';
import { siteIdSchema, uuidv7, uuidv7Floor } from '../ids.ts';
import { formMessages } from '../schema/index.ts';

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

const MAX_PAGE = 100;

const SETTABLE_FROM = {
  read: ['new'],
  handled: ['new', 'read'],
} as const;

const targetSchema = z.enum(['read', 'handled']);

const listSchema = z.strictObject({
  before: siteIdSchema.optional(),
  size: z.int().min(1).max(MAX_PAGE),
});

export async function listFormMessages(
  scope: SiteScope,
  siteId: string,
  input: z.input<typeof listSchema>,
) {
  const site = siteIdSchema.parse(siteId);
  const { before, size } = listSchema.parse(input);
  const rows = await scope.db
    .select({
      id: formMessages.id,
      status: formMessages.status,
      answers: formMessages.answers,
      createdAt: formMessages.createdAt,
    })
    .from(formMessages)
    .where(and(eq(formMessages.siteId, site), before ? lt(formMessages.id, before) : undefined))
    .orderBy(desc(formMessages.id))
    .limit(size + 1);
  const page = rows.slice(0, size);
  return { messages: page, next: rows.length > size ? (page.at(-1)?.id ?? null) : null };
}

export async function readFormMessageCounts(scope: SiteScope, siteId: string) {
  const site = siteIdSchema.parse(siteId);
  const rows = await scope.db
    .select({ status: formMessages.status, total: count() })
    .from(formMessages)
    .where(eq(formMessages.siteId, site))
    .groupBy(formMessages.status);
  return {
    total: rows.reduce((sum, row) => sum + row.total, 0),
    unread: rows.find((row) => row.status === 'new')?.total ?? 0,
  };
}

export async function hasFormMessages(scope: SiteScope, siteId: string) {
  const site = siteIdSchema.parse(siteId);
  const row = await scope.db
    .select({ id: formMessages.id })
    .from(formMessages)
    .where(eq(formMessages.siteId, site))
    .limit(1)
    .get();
  return row !== undefined;
}

const inSite = (siteId: string, messageId: string) =>
  and(
    eq(formMessages.siteId, siteIdSchema.parse(siteId)),
    eq(formMessages.id, siteIdSchema.parse(messageId)),
  );

export async function setFormMessageStatus(
  scope: SiteScope,
  siteId: string,
  messageId: string,
  status: z.input<typeof targetSchema>,
): Promise<'changed' | 'unchanged' | 'missing'> {
  const target = targetSchema.parse(status);
  const changed = await scope.db
    .update(formMessages)
    .set({ status: target, updatedAt: scope.now() })
    .where(and(inSite(siteId, messageId), inArray(formMessages.status, SETTABLE_FROM[target])))
    .run();
  if (changed.meta.changes > 0) return 'changed';
  const present = await scope.db
    .select({ id: formMessages.id })
    .from(formMessages)
    .where(inSite(siteId, messageId))
    .get();
  return present ? 'unchanged' : 'missing';
}

export async function deleteFormMessage(scope: SiteScope, siteId: string, messageId: string) {
  const result = await scope.db.delete(formMessages).where(inSite(siteId, messageId)).run();
  return result.meta.changes > 0;
}

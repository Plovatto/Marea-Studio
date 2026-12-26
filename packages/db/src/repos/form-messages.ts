import { contactMessageBytes, contactRequestSchema, LIMITS } from '@marea/schema';
import { and, count, desc, eq, inArray, lt, sql } from 'drizzle-orm';
import { z } from 'zod';
import { batch, type SiteScope } from '../context.ts';
import { siteIdSchema, uuidv7, uuidv7Floor } from '../ids.ts';
import { formMessages } from '../schema/index.ts';
import { insertOnce, type InsertOutcome } from './insert-outcome.ts';
import { pageOf, pageQuery } from './paging.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

const MAX_PURGE_BATCH = 500;

const newMessageSchema = z.strictObject({
  requestId: contactRequestSchema.shape.requestId,
  answers: z
    .string()
    .min(2)
    .refine((text) => contactMessageBytes(text) <= LIMITS.contactMessageBytes),
});

export async function storeFormMessage(
  scope: SiteScope,
  siteId: string,
  input: z.input<typeof newMessageSchema>,
): Promise<InsertOutcome> {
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
  return insertOnce(scope, insert, present);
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

const SETTABLE_FROM = {
  read: ['new'],
  handled: ['new', 'read'],
} as const;

const targetSchema = z.enum(['read', 'handled']);

export const MESSAGE_COLUMNS = {
  id: formMessages.id,
  status: formMessages.status,
  answers: formMessages.answers,
  createdAt: formMessages.createdAt,
};

export async function listFormMessages(
  scope: SiteScope,
  siteId: string,
  input: z.input<typeof pageQuery>,
) {
  const site = siteIdSchema.parse(siteId);
  const { before, size } = pageQuery.parse(input);
  const rows = await scope.db
    .select(MESSAGE_COLUMNS)
    .from(formMessages)
    .where(and(eq(formMessages.siteId, site), before ? lt(formMessages.id, before) : undefined))
    .orderBy(desc(formMessages.id))
    .limit(size + 1);
  const { page, next } = pageOf(rows, size);
  return { messages: page, next };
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

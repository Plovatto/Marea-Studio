import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { startOfUtcDay, utcDay } from '../day.ts';
import { uuidv7 } from '../ids.ts';
import { emailLog, type EMAIL_KINDS } from '../schema/index.ts';

type EmailKind = (typeof EMAIL_KINDS)[number];

export const EMAIL_DAILY_LIMIT = 100;
export const INVITATION_DAILY_LIMIT = 70;

export async function recordEmail(d1: D1Database, kind: EmailKind, now: number) {
  await drizzle(d1)
    .insert(emailLog)
    .values({ id: uuidv7(now), kind, sentAt: new Date(now) });
}

export async function reserveEmail(
  d1: D1Database,
  input: { kind: EmailKind; max: number; now: number },
): Promise<string | null> {
  const id = uuidv7(input.now);
  const since = startOfUtcDay(input.now);
  const rows = await drizzle(d1)
    .insert(emailLog)
    .select(
      sql`select ${id}, ${input.kind}, ${input.now} where (
        select count(*) from email_log where sent_at >= ${since}
      ) + (
        select count(*) from site_notices where day = ${utcDay(input.now)} and coalesce(sent_at, 1) > 0
      ) < ${input.max}`,
    )
    .returning({ id: emailLog.id });
  return rows[0]?.id ?? null;
}

export async function releaseEmail(d1: D1Database, id: string) {
  await drizzle(d1)
    .delete(emailLog)
    .where(sql`${emailLog.id} = ${id}`);
}

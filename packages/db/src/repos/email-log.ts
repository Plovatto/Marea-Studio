import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { startOfUtcDay, utcDay } from '../day.ts';
import { uuidv7 } from '../ids.ts';
import { emailLog, type EMAIL_KINDS } from '../schema/index.ts';

type EmailKind = (typeof EMAIL_KINDS)[number];

export const EMAIL_DAILY_LIMIT = 100;
export const INVITATION_DAILY_LIMIT = 70;

export const emailsSentOn = (now: number) =>
  sql`((select count(*) from email_log where sent_at >= ${startOfUtcDay(now)}) + (
    select count(*) from site_notices where day = ${utcDay(now)} and coalesce(sent_at, 1) > 0
  ))`;

export async function reserveEmail(
  d1: D1Database,
  input: { kind: EmailKind; max: number; now: number },
): Promise<string | null> {
  const id = uuidv7(input.now);
  const rows = await drizzle(d1)
    .insert(emailLog)
    .select(
      sql`select ${id}, ${input.kind}, ${input.now} where ${emailsSentOn(input.now)} < ${input.max}`,
    )
    .returning({ id: emailLog.id });
  return rows[0]?.id ?? null;
}

export async function releaseEmail(d1: D1Database, id: string) {
  await drizzle(d1)
    .delete(emailLog)
    .where(sql`${emailLog.id} = ${id}`);
}

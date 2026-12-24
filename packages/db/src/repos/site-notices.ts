import { LIMITS } from '@marea/schema';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { batch } from '../context.ts';
import { startOfUtcDay, utcDay } from '../day.ts';
import { siteIdSchema, uuidv7Floor } from '../ids.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

const KEPT_DAYS = 7;

const STALE_CLAIM_MS = 60 * 60 * 1000;

const timeSchema = z.int().min(0);

const candidatesSchema = z.strictObject({
  now: timeSchema,
  limit: z.int().min(1).max(50),
});

interface NoticeCandidate {
  siteId: string;
  siteName: string;
  email: string;
  locale: string | null;
  pending: number;
}

export async function findNoticeCandidates(
  d1: D1Database,
  input: z.input<typeof candidatesSchema>,
): Promise<NoticeCandidate[]> {
  const { now, limit } = candidatesSchema.parse(input);
  const since = uuidv7Floor(now - LIMITS.contactNoticeWindowDays * DAY_MS);
  const [result] = await batch({ d1 }, [
    sql`select m.site_id as siteId, s.name as siteName, u.email as email, u.locale as locale,
        count(*) as pending
      from form_messages m
      join sites s on s.id = m.site_id
      join user u on u.id = s.owner_user_id
      join site_drafts d on d.site_id = m.site_id
      where m.id >= ${since} and m.status = 'new'
        and json_extract(d.json, '$.apps.contact_form.enabled') = 1
        and json_extract(d.json, '$.apps.contact_form.config.notify') = 1
        and m.created_at > coalesce(
          (select max(n.sent_at) from site_notices n where n.site_id = m.site_id), 0)
        and not exists (
          select 1 from site_notices n where n.site_id = m.site_id and n.day = ${utcDay(now)})
      group by m.site_id
      order by min(m.id)
      limit ${limit}`,
  ]);
  return (result?.results ?? []) as unknown as NoticeCandidate[];
}

const claimSchema = z.strictObject({ siteId: siteIdSchema, now: timeSchema });

export async function claimNotice(
  d1: D1Database,
  input: z.input<typeof claimSchema>,
): Promise<boolean> {
  const { siteId, now } = claimSchema.parse(input);
  const day = utcDay(now);
  const [result] = await batch({ d1 }, [
    sql`insert into site_notices (site_id, day, sent_at, created_at)
      select ${siteId}, ${day}, null, ${now}
      where (select count(*) from site_notices where day = ${day}) < ${LIMITS.noticesPerDay}
        and (select count(*) from site_notices where day = ${day})
          + (select count(*) from email_log where sent_at >= ${startOfUtcDay(now)})
          < ${LIMITS.emailsBeforeNotices}
      on conflict (site_id, day) do nothing`,
  ]);
  return (result?.meta.changes ?? 0) > 0;
}

export async function confirmNotice(
  d1: D1Database,
  input: z.input<typeof claimSchema>,
): Promise<void> {
  const { siteId, now } = claimSchema.parse(input);
  await batch({ d1 }, [
    sql`update site_notices set sent_at = ${now} where site_id = ${siteId} and day = ${utcDay(now)}`,
  ]);
}

export async function releaseNotice(
  d1: D1Database,
  input: z.input<typeof claimSchema>,
): Promise<void> {
  const { siteId, now } = claimSchema.parse(input);
  await batch({ d1 }, [
    sql`delete from site_notices where site_id = ${siteId} and day = ${utcDay(now)} and sent_at is null`,
  ]);
}

export async function sweepNotices(d1: D1Database, now: number): Promise<void> {
  const time = timeSchema.parse(now);
  await batch({ d1 }, [
    sql`delete from site_notices where day < ${utcDay(time - KEPT_DAYS * DAY_MS)}`,
    sql`delete from site_notices where sent_at is null and created_at < ${time - STALE_CLAIM_MS}`,
  ]);
}

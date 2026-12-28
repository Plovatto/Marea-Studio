import { LIMITS } from '@marea/schema';
import { sql, type SQL } from 'drizzle-orm';
import { batch } from '../context.ts';
import { purgeSizeSchema } from '../purge-size.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

interface PurgeInput {
  now: number;
  size: number;
}

async function purge(d1: D1Database, statement: SQL): Promise<number> {
  const [result] = await batch({ d1 }, [statement]);
  return result?.meta.changes ?? 0;
}

export async function purgeExpiredSessions(d1: D1Database, input: PurgeInput): Promise<number> {
  const size = purgeSizeSchema.parse(input.size);
  return purge(
    d1,
    sql`delete from session where id in (
      select id from session where expires_at < ${input.now} order by expires_at limit ${size}
    )`,
  );
}

export async function purgeExpiredVerifications(
  d1: D1Database,
  input: PurgeInput,
): Promise<number> {
  const size = purgeSizeSchema.parse(input.size);
  return purge(
    d1,
    sql`delete from verification where id in (
      select id from verification where expires_at < ${input.now} order by expires_at limit ${size}
    )`,
  );
}

export async function purgeStaleInvitations(d1: D1Database, input: PurgeInput): Promise<number> {
  const size = purgeSizeSchema.parse(input.size);
  const before = input.now - LIMITS.invitationRetentionDays * DAY_MS;
  return purge(
    d1,
    sql`delete from invitation where id in (
      select id from invitation
      where (status = 'pending' and expires_at < ${before})
        or (status <> 'pending' and created_at < ${before})
      order by created_at limit ${size}
    )`,
  );
}

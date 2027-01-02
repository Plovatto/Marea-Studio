import { PRODUCT_FORMS_KEY } from '@marea/schema';
import { sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { batch } from '../context.ts';
import { utcDay } from '../day.ts';
import { activeUsersOn, creditsUsedOn } from './ai-credits.ts';
import { provedDomains } from './domains.ts';
import { emailsSentOn } from './email-log.ts';

const totalRow = z.object({ total: z.int().min(0) });

const productFormsOn = (now: number) => {
  const key = [PRODUCT_FORMS_KEY, utcDay(now)].join(':');
  return sql`coalesce((select count from auth_limits where key = ${key} and expires_at > ${now}), 0)`;
};

const kvWritesOn = (now: number) =>
  sql`coalesce((select count from kv_writes where day = ${utcDay(now)}), 0)`;

export async function readProductUsage(d1: D1Database, now: number, aiDay: string) {
  const day = utcDay(now);
  const counters: Record<string, SQL> = {
    emails: emailsSentOn(now),
    forms: productFormsOn(now),
    aiUsers: activeUsersOn(aiDay),
    aiCredits: creditsUsedOn(aiDay),
    domains: provedDomains,
    kvWrites: kvWritesOn(now),
    sites: sql`(select count(*) from sites)`,
    users: sql`(select count(*) from user)`,
  };
  const entries = Object.entries(counters);
  const results = await batch(
    { d1 },
    entries.map(([, counter]) => sql`select ${counter} as total`),
  );
  const read = (name: string) =>
    totalRow.parse(results[entries.findIndex(([key]) => key === name)]?.results[0]).total;
  return {
    day,
    emails: read('emails'),
    forms: read('forms'),
    aiUsers: read('aiUsers'),
    aiCredits: read('aiCredits'),
    domains: read('domains'),
    kvWrites: read('kvWrites'),
    sites: read('sites'),
    users: read('users'),
  };
}

export type ProductUsage = Awaited<ReturnType<typeof readProductUsage>>;

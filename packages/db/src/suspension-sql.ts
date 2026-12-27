import { z } from 'zod';
import { siteIdSchema } from './ids.ts';

const instantSchema = z.int().positive();

export const siteBySlugSql = (slug: string) => {
  const safe = z
    .string()
    .regex(/^[a-z0-9-]{3,32}$/)
    .parse(slug);
  return `select id, suspended_at from sites where slug = '${safe}'`;
};

export const activeHostnamesSql = (siteId: string) =>
  `select hostname from domains where site_id = '${siteIdSchema.parse(siteId)}' and state = 'active'`;

export function suspensionSql(siteId: string, suspendedAt: number | null) {
  const id = siteIdSchema.parse(siteId);
  if (suspendedAt === null) {
    return `update sites set suspended_at = null where id = '${id}' and suspended_at is not null`;
  }
  return `update sites set suspended_at = ${String(instantSchema.parse(suspendedAt))} where id = '${id}' and suspended_at is null`;
}

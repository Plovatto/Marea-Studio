import { z } from 'zod';
import { siteIdSchema } from './ids.ts';

const instantSchema = z.int().positive();

const slugArgument = z.string().regex(/^[a-z0-9-]{3,32}$/);

type Param = string | number | null;

export interface Statement {
  sql: string;
  params: Param[];
}

export const siteBySlugSql = (slug: string): Statement => ({
  sql: 'select id, suspended_at from sites where slug = ?',
  params: [slugArgument.parse(slug)],
});

export const activeHostnamesSql = (siteId: string): Statement => ({
  sql: "select hostname from domains where site_id = ? and state = 'active'",
  params: [siteIdSchema.parse(siteId)],
});

export function suspensionSql(siteId: string, suspendedAt: number | null): Statement {
  const id = siteIdSchema.parse(siteId);
  if (suspendedAt === null) {
    return {
      sql: 'update sites set suspended_at = null where id = ? and suspended_at is not null',
      params: [id],
    };
  }
  return {
    sql: 'update sites set suspended_at = ? where id = ? and suspended_at is null',
    params: [instantSchema.parse(suspendedAt), id],
  };
}

const literal = (value: Param) =>
  typeof value === 'string' ? `'${value.replaceAll("'", "''")}'` : String(value);

export function inlineSql({ sql, params }: Statement) {
  let index = 0;
  return sql.replaceAll('?', () => literal(params[index++] ?? null));
}

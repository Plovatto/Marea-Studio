import { DB } from './setup.ts';

export const numbers = (rows: number) =>
  `with recursive n(i) as (select 1 union all select i + 1 from n where i < ${String(rows)})`;

export const count = async (table: string, where = '1 = 1') =>
  (
    await DB.prepare(`select count(*) as total from ${table} where ${where}`).first<{
      total: number;
    }>()
  )?.total ?? 0;

export const ownerOf = async () =>
  (await DB.prepare('select id from user limit 1').first<{ id: string }>())?.id ?? '';

export const withOrganization = async (siteId: string) => {
  await DB.prepare(
    "insert or ignore into organization (id, name, slug, created_at) values (?, 'Loja', ?, 0)",
  )
    .bind(siteId, siteId)
    .run();
};

export const seedSessions = (userId: string, rows: number, expiresAt: number) =>
  DB.prepare(
    `${numbers(rows)} insert into session (id, user_id, token, expires_at, ip_address, user_agent, created_at, updated_at)
      select 'old-' || i, ?, 'old-token-' || i, ?, '203.0.113.7', 'agent', 0, 0 from n`,
  )
    .bind(userId, expiresAt)
    .run();

export const seedVerifications = (rows: number, expiresAt: number) =>
  DB.prepare(
    `${numbers(rows)} insert into verification (id, identifier, value, expires_at, created_at, updated_at)
      select 'old-' || i, 'ana@example.com', 'code', ?, 0, 0 from n`,
  )
    .bind(expiresAt)
    .run();

export const seedInvitations = (siteId: string, userId: string, rows: number, expiresAt: number) =>
  DB.prepare(
    `${numbers(rows)} insert into invitation
        (id, organization_id, email, role, status, expires_at, created_at, inviter_id)
      select 'old-' || i, ?, 'guest-' || i || '@example.test', 'equipe', 'pending', ?, 0, ? from n`,
  )
    .bind(siteId, expiresAt, userId)
    .run();

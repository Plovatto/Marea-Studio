import { siteSchema } from '@marea/schema';
import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { beforeEach } from 'vitest';
import example from '../../schema/examples/basic-site.json';
import { changeSlug, createSite, openContext, openSiteScope, type Context } from '../src/index.ts';

interface TestEnv {
  DB: D1Database;
  TEST_MIGRATIONS: Parameters<typeof applyD1Migrations>[1];
}

const { DB, TEST_MIGRATIONS } = env as unknown as TestEnv;

export const DAY = 24 * 60 * 60 * 1000;
export const START = Date.UTC(2026, 0, 1);

export const site = siteSchema.parse(example);

export const clock = { now: START };

const contextFor = (userId: string) => openContext({ d1: DB, userId, now: () => clock.now });

export const ana = () => contextFor('ana');
export const bia = () => contextFor('bia');

export const KV_LIMIT = 800;

export const create = (context: Context, slug: string) =>
  createSite(context, { name: slug, slug, site, maxSitesPerOwner: 3, kvDailyLimit: KV_LIMIT });

export const moveSlug = (context: Context, siteId: string, slug: string) =>
  changeSlug(context, siteId, slug, { kvDailyLimit: KV_LIMIT });

export const exec = (query: string, ...values: unknown[]) =>
  DB.prepare(query)
    .bind(...values)
    .run();

export { DB };

export const used = async () =>
  (await DB.prepare('select sum(count) as total from kv_writes').first<{ total: number }>())?.total;

export function useSite(slug: string) {
  useDatabase();
  const current = { id: '' };
  beforeEach(async () => {
    current.id = (await create(ana(), slug)).id;
  });
  return current;
}

export function useDatabase() {
  beforeEach(async () => {
    clock.now = START;
    await applyD1Migrations(DB, TEST_MIGRATIONS);
    await DB.batch(
      [
        'ai_page_runs',
        'ai_ledger',
        'ai_user_key',
        'ai_key_invite',
        'ai_usage',
        'ai_quota_config',
        'auth_limits',
        'kv_writes',
        'deleted_slugs',
        'verification',
        'site_versions',
        'site_drafts',
        'app_secrets',
        'invitation',
        'member',
        'organization',
        'email_log',
        'domains',
        'booking_slots',
        'bookings',
        'form_messages',
        'mailing_contacts',
        'testimonial_submissions',
        'site_stats_daily',
        'site_notices',
        'charges',
        'subscribers',
        'site_slugs',
        'sites',
        'user',
      ].map((table) => DB.prepare(`delete from ${table}`)),
    );
    await DB.batch(
      ['ana', 'bia'].map((id) =>
        DB.prepare(
          'insert into user (id, name, email, created_at, updated_at) values (?, ?, ?, 0, 0)',
        ).bind(id, id, `${id}@example.test`),
      ),
    );
  });
}

export function countingDatabase(queries: string[]): D1Database {
  return new Proxy(DB, {
    get(target, key): unknown {
      const value: unknown = Reflect.get(target, key);
      if (key === 'prepare') {
        return (query: string) => {
          queries.push(query);
          return target.prepare(query);
        };
      }
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
}

export async function planDetails(query: string, bind: (marks: number) => unknown[]) {
  const marks = query.split('?').length - 1;
  const plan = await DB.prepare(`explain query plan ${query}`)
    .bind(...bind(marks))
    .all<{ detail: string }>();
  return plan.results.map((row) => row.detail).join(' ');
}

export const scope = () => openSiteScope({ d1: DB, now: () => clock.now });

export const request = (index: number) => `request-${String(index).padStart(8, '0')}`;

export const rowId = (index: number) =>
  `01890000-0000-7000-8000-${String(index).padStart(12, '0')}`;

export const seedRows = (
  count: number,
  from: number,
  prepare: (index: number) => D1PreparedStatement,
) => DB.batch(Array.from({ length: count }, (_, index) => prepare(from + index)));

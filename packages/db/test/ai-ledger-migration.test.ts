import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { consumeCredits } from '../src/index.ts';
import { ana, DB, exec, useDatabase } from './setup.ts';

useDatabase();

interface Migration {
  name: string;
  queries: string[];
}

const { TEST_MIGRATIONS } = env as unknown as { TEST_MIGRATIONS: Migration[] };

const queriesOf = (prefix: string) =>
  TEST_MIGRATIONS.find((migration) => migration.name.startsWith(prefix))?.queries ?? [];

const run = async (queries: string[]) => {
  for (const query of queries) await DB.prepare(query).run();
};

const insert = (requestId: string, action: string, credits = 1) =>
  exec(
    'insert into ai_ledger (user_id, day, request_id, action, credits, created_at) values (?, ?, ?, ?, ?, 1)',
    'ana',
    '2026-01-01',
    requestId,
    action,
    credits,
  );

const rows = async () =>
  (
    await DB.prepare(
      'select user_id, day, request_id, action, credits from ai_ledger order by id',
    ).all()
  ).results;

describe('ai ledger translate action', () => {
  it('records a translation charge', async () => {
    await consumeCredits(ana(), {
      day: '2026-01-01',
      requestId: 'publishrequest0001-en-0',
      action: 'translate',
      credits: 3,
      fallbackQuota: 10,
    });

    expect(await rows()).toEqual([
      {
        user_id: 'ana',
        day: '2026-01-01',
        request_id: 'publishrequest0001-en-0',
        action: 'translate',
        credits: 3,
      },
    ]);
  });

  it('still refuses unknown actions and out of range credits', async () => {
    await expect(insert('request-0001', 'refund')).rejects.toThrow();
    await expect(insert('request-0002', 'translate', 0)).rejects.toThrow();
    await expect(insert('request-0003', 'translate', 101)).rejects.toThrow();
    await expect(insert('short', 'translate')).rejects.toThrow();
    await insert('request-0004', 'translate', 100);
  });

  it('rebuilds a ledger that already has rows without losing any', async () => {
    await DB.prepare('drop table ai_ledger').run();
    await run(queriesOf('0005').filter((query) => query.includes('ai_ledger')));
    await insert('request-0001', 'create_page', 10);
    await insert('request-0002', 'adjust', 1);
    const before = await rows();

    await run(queriesOf('0012'));

    expect(await rows()).toEqual(before);
    expect(before).toHaveLength(2);
    await insert('request-0003', 'translate', 2);
    await expect(insert('request-0003', 'translate', 2)).rejects.toThrow();
    const indexes = await DB.prepare(
      "select name from sqlite_master where type = 'index' and tbl_name = 'ai_ledger' and name like 'ai_ledger_%' order by name",
    ).all();
    expect(indexes.results).toEqual([
      { name: 'ai_ledger_day_idx' },
      { name: 'ai_ledger_request_unique' },
    ]);
  });
});

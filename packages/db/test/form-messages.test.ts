import { LIMITS } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { DbError, openSiteScope, purgeFormMessages, storeFormMessage } from '../src/index.ts';
import {
  ana,
  bia,
  clock,
  countingDatabase,
  create,
  DAY,
  DB,
  request,
  rowId,
  scope,
  seedRows,
  START,
  useDatabase,
} from './setup.ts';

useDatabase();

const answers = (text = 'Hello') => JSON.stringify({ field000001: text });

const total = async (siteId?: string) => {
  const statement = DB.prepare(
    `select count(*) as total from form_messages ${siteId ? 'where site_id = ?' : ''}`,
  );
  const row = await statement.bind(...(siteId ? [siteId] : [])).first<{ total: number }>();
  return row?.total;
};

const seed = (siteId: string, count: number, from = 0) =>
  seedRows(count, from, (index) =>
    DB.prepare(
      `insert into form_messages (id, site_id, request_id, status, answers, size, created_at, updated_at)
       values (?, ?, ?, 'new', '{}', 2, 0, 0)`,
    ).bind(rowId(index), siteId, request(index)),
  );

describe('form messages', () => {
  it('stores a message as new with its size, answers and request id', async () => {
    const { id } = await create(ana(), 'ana-site');

    expect(await storeFormMessage(scope(), id, { requestId: request(1), answers: answers() })).toBe(
      'stored',
    );

    const row = await DB.prepare('select * from form_messages').first();
    expect(row).toMatchObject({
      site_id: id,
      request_id: request(1),
      status: 'new',
      answers: answers(),
      size: answers().length,
      created_at: START,
      updated_at: START,
    });
  });

  it('applies a repeated request id once and says it was already stored', async () => {
    const { id } = await create(ana(), 'ana-site');

    const first = await storeFormMessage(scope(), id, {
      requestId: request(1),
      answers: answers(),
    });
    const second = await storeFormMessage(scope(), id, {
      requestId: request(1),
      answers: answers('Other'),
    });

    expect([first, second]).toEqual(['stored', 'repeated']);
    expect(await total()).toBe(1);
    expect(
      (await DB.prepare('select answers from form_messages').first<{ answers: string }>())?.answers,
    ).toBe(answers());
  });

  it('lets two sites use the same request id', async () => {
    const one = await create(ana(), 'ana-site');
    const two = await create(bia(), 'bia-site');

    await storeFormMessage(scope(), one.id, { requestId: request(1), answers: answers() });
    const outcome = await storeFormMessage(scope(), two.id, {
      requestId: request(1),
      answers: answers(),
    });

    expect(outcome).toBe('stored');
    expect(await total()).toBe(2);
  });

  it('accepts exactly the inbox size and refuses the next message', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, LIMITS.contactInbox - 1);

    const last = await storeFormMessage(scope(), id, {
      requestId: request(900),
      answers: answers(),
    });
    const over = await storeFormMessage(scope(), id, {
      requestId: request(901),
      answers: answers(),
    });

    expect([last, over]).toEqual(['stored', 'full']);
    expect(LIMITS.contactInbox).toBe(500);
    expect(await total(id)).toBe(500);
  });

  it('still answers a repeated request when the inbox is full', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, LIMITS.contactInbox);

    const outcome = await storeFormMessage(scope(), id, {
      requestId: request(3),
      answers: answers(),
    });

    expect(outcome).toBe('repeated');
    expect(await total(id)).toBe(500);
  });

  it('counts the inbox of each site apart', async () => {
    const one = await create(ana(), 'ana-site');
    const two = await create(bia(), 'bia-site');
    await seed(one.id, LIMITS.contactInbox);

    const outcome = await storeFormMessage(scope(), two.id, {
      requestId: request(1),
      answers: answers(),
    });

    expect(outcome).toBe('stored');
  });

  it('answers NOT_FOUND for a site that does not exist', async () => {
    const error = await storeFormMessage(scope(), '01890000-0000-7000-8000-00000000ffff', {
      requestId: request(1),
      answers: answers(),
    }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(DbError);
    expect((error as DbError).code).toBe('NOT_FOUND');
    expect(await total()).toBe(0);
  });

  it('refuses a bad site id, a bad request id and answers that are empty or too big', async () => {
    const { id } = await create(ana(), 'ana-site');
    const bad = [
      storeFormMessage(scope(), 'x', { requestId: request(1), answers: answers() }),
      storeFormMessage(scope(), id, { requestId: 'short', answers: answers() }),
      storeFormMessage(scope(), id, {
        requestId: `${request(1)}${'a'.repeat(60)}`,
        answers: answers(),
      }),
      storeFormMessage(scope(), id, { requestId: request(1), answers: '' }),
      storeFormMessage(scope(), id, {
        requestId: request(1),
        answers: answers('a'.repeat(LIMITS.contactMessageBytes)),
      }),
    ];

    for (const attempt of bad) await expect(attempt).rejects.toThrow();
    expect(await total()).toBe(0);
  });

  it('measures the limit in bytes, so emoji weigh four each', async () => {
    const { id } = await create(ana(), 'ana-site');
    const fits = answers('😀'.repeat(2040));
    const over = answers('😀'.repeat(2050));

    expect(fits.length).toBeLessThan(LIMITS.contactMessageBytes);
    expect(new TextEncoder().encode(fits).length).toBeLessThanOrEqual(LIMITS.contactMessageBytes);
    expect(await storeFormMessage(scope(), id, { requestId: request(1), answers: fits })).toBe(
      'stored',
    );
    await expect(
      storeFormMessage(scope(), id, { requestId: request(2), answers: over }),
    ).rejects.toThrow();
    expect(
      (await DB.prepare('select size from form_messages').first<{ size: number }>())?.size,
    ).toBe(new TextEncoder().encode(fits).length);
  });

  it('is removed together with the site', async () => {
    const { id } = await create(ana(), 'ana-site');
    await storeFormMessage(scope(), id, { requestId: request(1), answers: answers() });

    await DB.prepare('delete from sites where id = ?').bind(id).run();

    expect(await total()).toBe(0);
  });

  it('writes a message with two statements and keeps three indexes, about four rows', async () => {
    const { id } = await create(ana(), 'ana-site');
    const queries: string[] = [];
    const counted = countingDatabase(queries);

    await storeFormMessage(openSiteScope({ d1: counted, now: () => clock.now }), id, {
      requestId: request(1),
      answers: answers(),
    });

    expect(queries).toHaveLength(2);
    const indexes = await DB.prepare(
      "select count(*) as total from sqlite_master where type = 'index' and tbl_name = 'form_messages'",
    ).first<{ total: number }>();
    expect(indexes?.total).toBe(3);
  });

  it.each([
    ['status', "update form_messages set status = 'lost'"],
    ['request id', "update form_messages set request_id = 'short'"],
    ['size', 'update form_messages set size = 8193'],
  ])('refuses a stored %s the rules do not allow', async (_name, change) => {
    const { id } = await create(ana(), 'ana-site');
    await storeFormMessage(scope(), id, { requestId: request(1), answers: answers() });

    await expect(DB.prepare(change).run()).rejects.toThrow();
  });
});

describe('form message retention', () => {
  const store = async (siteId: string, index: number, at: number) => {
    clock.now = at;
    await storeFormMessage(scope(), siteId, { requestId: request(index), answers: answers() });
  };

  const ids = async () =>
    (
      await DB.prepare('select request_id from form_messages order by id').all<{
        request_id: string;
      }>()
    ).results.map((row) => row.request_id);

  it('removes only messages older than 180 days', async () => {
    const { id } = await create(ana(), 'ana-site');
    const now = START + 400 * DAY;
    const cutoff = now - LIMITS.contactRetentionDays * DAY;
    await store(id, 1, cutoff - 1);
    await store(id, 2, cutoff);
    await store(id, 3, cutoff + 1);
    await store(id, 4, now);

    const removed = await purgeFormMessages(DB, { now, size: 100 });

    expect(removed).toBe(1);
    expect(LIMITS.contactRetentionDays).toBe(180);
    expect(await ids()).toEqual([request(2), request(3), request(4)]);
  });

  it('keeps day 179 and day 180 and removes day 181 of its age', async () => {
    const { id } = await create(ana(), 'ana-site');
    const now = START + 400 * DAY;
    await store(id, 1, now - 181 * DAY);
    await store(id, 2, now - 180 * DAY);
    await store(id, 3, now - 179 * DAY);

    expect(await purgeFormMessages(DB, { now, size: 100 })).toBe(1);
    expect(await ids()).toEqual([request(2), request(3)]);
  });

  it('works in small batches, oldest first, and a repeated run changes nothing', async () => {
    const { id } = await create(ana(), 'ana-site');
    const now = START + 400 * DAY;
    for (const index of [1, 2, 3, 4, 5]) await store(id, index, START + index * DAY);
    await store(id, 6, now);

    expect(await purgeFormMessages(DB, { now, size: 2 })).toBe(2);
    expect(await ids()).toEqual([request(3), request(4), request(5), request(6)]);
    expect(await purgeFormMessages(DB, { now, size: 2 })).toBe(2);
    expect(await purgeFormMessages(DB, { now, size: 2 })).toBe(1);
    expect(await purgeFormMessages(DB, { now, size: 2 })).toBe(0);
    expect(await ids()).toEqual([request(6)]);
  });

  it('removes the old messages of every site and refuses a batch size out of range', async () => {
    const one = await create(ana(), 'ana-site');
    const two = await create(bia(), 'bia-site');
    await store(one.id, 1, START);
    await store(two.id, 2, START);

    expect(await purgeFormMessages(DB, { now: START + 400 * DAY, size: 100 })).toBe(2);
    await expect(purgeFormMessages(DB, { now: START, size: 0 })).rejects.toThrow();
    await expect(purgeFormMessages(DB, { now: START, size: 501 })).rejects.toThrow();
  });
});

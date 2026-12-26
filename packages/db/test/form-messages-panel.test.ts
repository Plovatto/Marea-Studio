import { describe, expect, it } from 'vitest';
import {
  deleteFormMessage,
  hasFormMessages,
  listFormMessages,
  openSiteScope,
  readFormMessageCounts,
  setFormMessageStatus,
} from '../src/index.ts';
import { ana, bia, clock, create, DB, useDatabase } from './setup.ts';

useDatabase();

const scope = () => openSiteScope({ d1: DB, now: () => clock.now });

const idOf = (index: number) => `01890000-0000-7000-8000-${String(index).padStart(12, '0')}`;

const seed = (siteId: string, from: number, count: number, status = 'new', answers = '{}') =>
  DB.batch(
    Array.from({ length: count }, (_, index) =>
      DB.prepare(
        `insert into form_messages (id, site_id, request_id, status, answers, size, created_at, updated_at)
         values (?, ?, ?, ?, ?, 2, 5, 5)`,
      ).bind(
        idOf(from + index),
        siteId,
        `request-${String(from + index).padStart(8, '0')}`,
        status,
        answers,
      ),
    ),
  );

const statusOf = async (index: number) =>
  (
    await DB.prepare('select status, updated_at from form_messages where id = ?')
      .bind(idOf(index))
      .first<{ status: string; updated_at: number }>()
  )?.status;

describe('listing form messages', () => {
  it('lists newest first and pages by the id of the last message', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, 1, 5);

    const first = await listFormMessages(scope(), id, { size: 2 });
    const second = await listFormMessages(scope(), id, { size: 2, before: first.next ?? '' });
    const last = await listFormMessages(scope(), id, { size: 2, before: second.next ?? '' });

    expect(first.messages.map((row) => row.id)).toEqual([idOf(5), idOf(4)]);
    expect(second.messages.map((row) => row.id)).toEqual([idOf(3), idOf(2)]);
    expect(last.messages.map((row) => row.id)).toEqual([idOf(1)]);
    expect([first.next, second.next, last.next]).toEqual([idOf(4), idOf(2), null]);
  });

  it('has no next page when the list fits exactly', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, 1, 2);

    expect((await listFormMessages(scope(), id, { size: 2 })).next).toBeNull();
  });

  it('answers an empty list for a site with no messages', async () => {
    const { id } = await create(ana(), 'ana-site');

    expect(await listFormMessages(scope(), id, { size: 20 })).toEqual({ messages: [], next: null });
    expect(await hasFormMessages(scope(), id)).toBe(false);
    expect(await readFormMessageCounts(scope(), id)).toEqual({ total: 0, unread: 0 });
  });

  it('never lists the messages of another site', async () => {
    const one = await create(ana(), 'ana-site');
    const two = await create(bia(), 'bia-site');
    await seed(one.id, 1, 2);
    await seed(two.id, 10, 3);

    expect((await listFormMessages(scope(), one.id, { size: 20 })).messages).toHaveLength(2);
    expect(await hasFormMessages(scope(), two.id)).toBe(true);
  });

  it('keeps long text and emoji untouched', async () => {
    const { id } = await create(ana(), 'ana-site');
    const text = JSON.stringify({ field000001: `${'long '.repeat(700)}\u{1F600}` });
    await seed(id, 1, 1, 'new', text);

    expect((await listFormMessages(scope(), id, { size: 1 })).messages[0]?.answers).toBe(text);
  });

  it.each([
    { size: 0 },
    { size: 101 },
    { size: 1.5 },
    { size: 5, before: 'x' },
    { size: 5, extra: 1 },
  ])('refuses invalid input %j', async (input) => {
    const { id } = await create(ana(), 'ana-site');

    await expect(listFormMessages(scope(), id, input as never)).rejects.toThrow();
  });

  it('counts by status', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, 1, 3);
    await seed(id, 10, 2, 'read');
    await seed(id, 20, 1, 'handled');

    expect(await readFormMessageCounts(scope(), id)).toEqual({ total: 6, unread: 3 });
  });

  it('stops counting at the cap and never counts another site', async () => {
    const { id } = await create(ana(), 'ana-site');
    const other = await create(bia(), 'bia-site');
    await seed(id, 1, 130, 'read');
    await seed(id, 200, 3);
    await seed(other.id, 400, 150);

    expect(await readFormMessageCounts(scope(), id, 100)).toEqual({ total: 101, unread: 3 });
    expect(await readFormMessageCounts(scope(), id)).toEqual({ total: 133, unread: 3 });
    await expect(readFormMessageCounts(scope(), id, 0)).rejects.toThrow();
  });
});

describe('changing and deleting form messages', () => {
  it('moves new to read to handled and never back', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, 1, 1);
    clock.now = 99;

    expect(await setFormMessageStatus(scope(), id, idOf(1), 'read')).toBe('changed');
    expect(await statusOf(1)).toBe('read');
    expect(await setFormMessageStatus(scope(), id, idOf(1), 'read')).toBe('unchanged');
    expect(await setFormMessageStatus(scope(), id, idOf(1), 'handled')).toBe('changed');
    expect(await setFormMessageStatus(scope(), id, idOf(1), 'read')).toBe('unchanged');
    expect(await statusOf(1)).toBe('handled');
    expect(
      (await DB.prepare('select updated_at from form_messages').first<{ updated_at: number }>())
        ?.updated_at,
    ).toBe(99);
  });

  it('goes from new straight to handled', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, 1, 1);

    expect(await setFormMessageStatus(scope(), id, idOf(1), 'handled')).toBe('changed');
  });

  it('does not touch the updated time of a repeated change', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, 1, 1, 'handled');
    clock.now = 99;

    await setFormMessageStatus(scope(), id, idOf(1), 'handled');

    expect(
      (await DB.prepare('select updated_at from form_messages').first<{ updated_at: number }>())
        ?.updated_at,
    ).toBe(5);
  });

  it('refuses a status outside read and handled', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, 1, 1);

    await expect(setFormMessageStatus(scope(), id, idOf(1), 'new' as never)).rejects.toThrow();
    await expect(setFormMessageStatus(scope(), id, idOf(1), 'gone' as never)).rejects.toThrow();
  });

  it('reports a message of another site or a missing one as missing and changes nothing', async () => {
    const one = await create(ana(), 'ana-site');
    const two = await create(bia(), 'bia-site');
    await seed(two.id, 1, 1);

    expect(await setFormMessageStatus(scope(), one.id, idOf(1), 'read')).toBe('missing');
    expect(await setFormMessageStatus(scope(), one.id, idOf(77), 'read')).toBe('missing');
    expect(await deleteFormMessage(scope(), one.id, idOf(1))).toBe(false);
    expect(await statusOf(1)).toBe('new');
  });

  it('deletes one message once', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, 1, 2);

    expect(await deleteFormMessage(scope(), id, idOf(1))).toBe(true);
    expect(await deleteFormMessage(scope(), id, idOf(1))).toBe(false);
    expect((await listFormMessages(scope(), id, { size: 20 })).messages).toHaveLength(1);
  });
});

import { LIMITS } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  claimNotice,
  confirmNotice,
  findNoticeCandidates,
  failNotice,
  reserveEmail,
  sweepNotices,
} from '../src/index.ts';
import { ana, bia, create, DAY, DB, START, useDatabase } from './setup.ts';

useDatabase();

const NOON = START + 12 * 60 * 60 * 1000;

const idAt = (time: number, index: number) => {
  const hex = time.toString(16).padStart(12, '0');
  return `${hex.slice(0, 8)}-${hex.slice(8)}-7000-8000-${String(index).padStart(12, '0')}`;
};

let sequence = 0;

const message = (siteId: string, time: number) => {
  sequence += 1;
  return DB.prepare(
    `insert into form_messages (id, site_id, request_id, status, answers, size, created_at, updated_at)
     values (?, ?, ?, 'new', '{}', 2, ?, ?)`,
  )
    .bind(idAt(time, sequence), siteId, `request-${String(sequence).padStart(8, '0')}`, time, time)
    .run();
};

const contactApp = (siteId: string, config: { enabled: boolean; notify: boolean }) =>
  DB.prepare(
    `update site_drafts set json = json_set(json, '$.apps.contact_form',
       json_object('enabled', json(?), 'config', json_object('sectionId', 'contactsec1', 'notify', json(?))))
     where site_id = ?`,
  )
    .bind(String(config.enabled), String(config.notify), siteId)
    .run();

const candidates = (now = NOON, limit = 10) => findNoticeCandidates(DB, { now, limit });

const noticeRows = async () =>
  (await DB.prepare('select site_id, day, sent_at from site_notices order by day').all()).results;

async function siteWithMessage(slug = 'ana-site', owner = ana(), time = NOON - 1000) {
  const { id } = await create(owner, slug);
  await contactApp(id, { enabled: true, notify: true });
  await message(id, time);
  return id;
}

describe('notice candidates', () => {
  it('finds a site with new messages, with the owner and the count', async () => {
    const id = await siteWithMessage();
    await message(id, NOON - 500);
    await DB.prepare(
      "update user set locale = 'es', locale_source = 'chosen' where id = 'ana'",
    ).run();

    expect(await candidates()).toEqual([
      { siteId: id, siteName: 'ana-site', email: 'ana@example.test', locale: 'es', pending: 2 },
    ]);
  });

  it('skips a site whose notify setting is off', async () => {
    const id = await siteWithMessage();
    await contactApp(id, { enabled: true, notify: false });

    expect(await candidates()).toEqual([]);
  });

  it('still finds a site whose app was turned off in the draft, because the stored messages came from a live form', async () => {
    const id = await siteWithMessage();
    await contactApp(id, { enabled: false, notify: true });

    expect(await candidates()).toHaveLength(1);
  });

  it('plans a search on the id window, never a scan of the whole table', async () => {
    await siteWithMessage();
    const explain = new Proxy(DB, {
      get(target, key): unknown {
        const value: unknown = Reflect.get(target, key);
        if (key === 'prepare') {
          return (query: string) => target.prepare(`explain query plan ${query}`);
        }
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });

    const plan = (await findNoticeCandidates(explain, { now: NOON, limit: 5 })) as unknown as {
      detail: string;
    }[];
    const onMessages = plan.map((row) => row.detail).filter((detail) => detail.includes(' m '));

    expect(onMessages.length).toBeGreaterThan(0);
    expect(onMessages.some((detail) => detail.startsWith('SEARCH'))).toBe(true);
    expect(onMessages.some((detail) => detail.startsWith('SCAN'))).toBe(false);
  });

  it('serves the next site once the first one failed, instead of returning the failing one again', async () => {
    const first = await siteWithMessage('ana-one', ana(), NOON - 2000);
    const second = await siteWithMessage('ana-two', ana(), NOON - 1000);

    expect((await candidates(NOON, 1)).map((row) => row.siteId)).toEqual([first]);
    await claimNotice(DB, { siteId: first, now: NOON });
    await failNotice(DB, { siteId: first, now: NOON });

    expect((await candidates(NOON, 1)).map((row) => row.siteId)).toEqual([second]);
    expect((await candidates(NOON + DAY, 2)).map((row) => row.siteId)).toEqual([first, second]);
  });

  it('skips a site with no contact app, read messages and old messages', async () => {
    const plain = await create(ana(), 'plain-site');
    await message(plain.id, NOON - 1000);
    const read = await siteWithMessage('read-site');
    await DB.prepare('update form_messages set status = ? where site_id = ?')
      .bind('read', read)
      .run();
    await siteWithMessage('old-site', bia(), NOON - (LIMITS.contactNoticeWindowDays + 1) * DAY);
    expect(await candidates()).toEqual([]);
  });

  it('skips a site that already has a notice today and takes only newer messages after one', async () => {
    const id = await siteWithMessage();
    await claimNotice(DB, { siteId: id, now: NOON });
    await confirmNotice(DB, { siteId: id, now: NOON });

    expect(await candidates(NOON + 1000)).toEqual([]);
    expect(await candidates(NOON + DAY)).toEqual([]);

    await message(id, NOON + 5000);

    expect(await candidates(NOON + 1000)).toEqual([]);
    expect((await candidates(NOON + DAY)).map((row) => row.pending)).toEqual([1]);
  });

  it('respects the limit', async () => {
    await siteWithMessage('ana-one');
    await siteWithMessage('ana-two');

    expect(await candidates(NOON, 1)).toHaveLength(1);
  });
});

describe('notice slots', () => {
  it('gives one slot per site per day and a new one the next day', async () => {
    const id = await siteWithMessage();

    expect(await claimNotice(DB, { siteId: id, now: NOON })).toBe(true);
    expect(await claimNotice(DB, { siteId: id, now: NOON + 1000 })).toBe(false);
    expect(await claimNotice(DB, { siteId: id, now: NOON + DAY })).toBe(true);
  });

  it('keeps a failed site closed for the day without using a product slot, and leaves a confirmed one alone', async () => {
    const id = await siteWithMessage();
    await claimNotice(DB, { siteId: id, now: NOON });
    await failNotice(DB, { siteId: id, now: NOON });

    expect(await noticeRows()).toEqual([{ site_id: id, day: '2026-01-01', sent_at: 0 }]);
    expect(await claimNotice(DB, { siteId: id, now: NOON + 1000 })).toBe(false);
    expect(await reserveEmail(DB, { kind: 'invitation', max: 1, now: NOON + 1000 })).toEqual(
      expect.any(String),
    );
    expect(await claimNotice(DB, { siteId: id, now: NOON + DAY })).toBe(true);
    await confirmNotice(DB, { siteId: id, now: NOON + DAY + 5 });
    await failNotice(DB, { siteId: id, now: NOON + DAY });

    expect(await noticeRows()).toEqual([
      { site_id: id, day: '2026-01-01', sent_at: 0 },
      { site_id: id, day: '2026-01-02', sent_at: NOON + DAY + 5 },
    ]);
  });

  it(`stops at ${String(LIMITS.noticesPerDay)} a day for the whole product`, async () => {
    const id = await siteWithMessage();
    const ids = Array.from(
      { length: LIMITS.noticesPerDay },
      (_, index) => `00000000-0000-7000-8000-${String(index).padStart(12, '0')}`,
    );
    await DB.batch(
      ids.flatMap((other, index) => [
        DB.prepare(
          "insert into sites (id, owner_user_id, slug, name, status, created_at) values (?, 'bia', ?, 'x', 'draft', 0)",
        ).bind(other, `cap-${String(index)}`),
        DB.prepare(
          "insert into site_notices (site_id, day, sent_at, created_at) values (?, '2026-01-01', 1, 1)",
        ).bind(other),
      ]),
    );

    expect(await claimNotice(DB, { siteId: id, now: NOON })).toBe(false);
    expect(await claimNotice(DB, { siteId: id, now: NOON + DAY })).toBe(true);
  });

  it('refuses a slot once the day already holds the e-mails limit, and counts only the same day', async () => {
    const id = await siteWithMessage();
    for (let index = 0; index < LIMITS.emailsBeforeNotices; index += 1) {
      await reserveEmail(DB, { kind: 'login_code', max: 100, now: NOON + index });
    }

    expect(await claimNotice(DB, { siteId: id, now: NOON + 100 })).toBe(false);
    expect(await claimNotice(DB, { siteId: id, now: NOON + DAY })).toBe(true);
  });

  it('counts notices in the invitation limit of the day', async () => {
    const id = await siteWithMessage();
    await claimNotice(DB, { siteId: id, now: NOON });
    const input = { kind: 'invitation', max: 1, now: NOON + 1000 } as const;

    expect(await reserveEmail(DB, input)).toBeNull();
    expect(await reserveEmail(DB, { ...input, max: 2 })).toEqual(expect.any(String));
    expect(await reserveEmail(DB, { ...input, now: NOON + DAY, max: 1 })).toEqual(
      expect.any(String),
    );
  });

  it('refuses an invalid site id', async () => {
    await expect(claimNotice(DB, { siteId: 'x', now: NOON })).rejects.toThrow();
  });
});

describe('sweeping notices', () => {
  it('drops notices older than a week and keeps the recent ones, finished or not', async () => {
    const id = await siteWithMessage();
    const old = await create(bia(), 'bia-site');
    await DB.batch([
      DB.prepare(
        "insert into site_notices (site_id, day, sent_at, created_at) values (?, '2025-12-01', 1, 1)",
      ).bind(old.id),
      DB.prepare(
        "insert into site_notices (site_id, day, sent_at, created_at) values (?, '2026-01-01', null, ?)",
      ).bind(id, NOON - 1000),
    ]);

    await sweepNotices(DB, NOON);

    expect((await noticeRows()).map((row) => row.site_id)).toEqual([id]);
  });
});

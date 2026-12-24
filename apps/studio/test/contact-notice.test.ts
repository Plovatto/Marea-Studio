import { LIMITS } from '@marea/schema';
import {
  createExecutionContext,
  createScheduledController,
  waitOnExecutionContext,
} from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { describe, expect, it, vi } from 'vitest';
import worker from '../workers/app.ts';
import { NAME_FIELD, NOTE_FIELD, seedMessage } from './contact-kit.ts';
import { createOtherSiteMember, createOwnedSite, DB, outbox, outside, useApp } from './setup.ts';

useApp();

const NOW = Date.UTC(2026, 5, 10, 12);
const DAY = 24 * 60 * 60 * 1000;
const SECRET = 'a private sentence nobody else should read';

const at = (time: number) => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(time);
};

const runCron = async (time = NOW) => {
  at(time);
  const context = createExecutionContext();
  worker.scheduled(createScheduledController(), env, context);
  await waitOnExecutionContext(context);
};

const setApp = (siteId: string, enabled: boolean, notify: boolean) =>
  DB.prepare(
    `update site_drafts set json = json_set(json, '$.apps.contact_form',
       json_object('enabled', json(?), 'config', json_object('sectionId', 'contactsec1', 'notify', json(?))))
     where site_id = ?`,
  )
    .bind(String(enabled), String(notify), siteId)
    .run();

async function site(email = 'ana@example.com', slug = 'loja', notify = true) {
  const owner = await createOwnedSite(email, slug);
  await setApp(owner.id, true, notify);
  return owner;
}

const notices = async () =>
  (await DB.prepare('select site_id, day, sent_at from site_notices order by day').all()).results;

const secretAnswers = { [NAME_FIELD]: 'Ana', [NOTE_FIELD]: SECRET };

describe('e-mail notice of new contact messages', () => {
  it('sends the owner one notice with the count and a link, never the message', async () => {
    const { id } = await site();
    await seedMessage(id, 1, { time: NOW - 1000, answers: secretAnswers });
    await seedMessage(id, 2, { time: NOW - 500, answers: secretAnswers });
    outbox.length = 0;

    await runCron();

    expect(outbox).toHaveLength(1);
    expect(outbox[0]?.to).toBe('ana@example.com');
    expect(outbox[0]?.subject).toContain('Loja');
    expect(outbox[0]?.text).toMatch(/Loja: 2\./);
    expect(outbox[0]?.text).toContain(`/admin/${id}/mensagens`);
    expect(JSON.stringify(outbox)).not.toContain(SECRET);
    expect(JSON.stringify(outbox)).not.toContain('Ana"');
    expect(await notices()).toEqual([{ site_id: id, day: '2026-06-10', sent_at: NOW }]);
  });

  it('writes in the language saved for the owner', async () => {
    const { id } = await site();
    await DB.prepare("update user set locale = 'pt-BR', locale_source = 'chosen'").run();
    await seedMessage(id, 1, { time: NOW - 1000 });
    outbox.length = 0;

    await runCron();

    expect(outbox[0]?.text).toContain('Mensagens novas');
  });

  it('batches: one notice a day, then only the messages that came after it', async () => {
    const { id } = await site();
    await seedMessage(id, 1, { time: NOW - 1000 });
    outbox.length = 0;

    await runCron();
    await seedMessage(id, 2, { time: NOW + 1000 });
    await runCron(NOW + 2000);
    await runCron(NOW + 3000);

    expect(outbox).toHaveLength(1);

    await runCron(NOW + DAY);

    expect(outbox).toHaveLength(2);
    expect(outbox[1]?.text).toMatch(/Loja: 1\./);
    await runCron(NOW + DAY + 1000);
    await runCron(NOW + 2 * DAY);
    expect(outbox).toHaveLength(2);
  });

  it.each([
    ['notify is off', true, false],
    ['the app is off', false, true],
  ])('sends nothing when %s', async (_name, enabled, notify) => {
    const { id } = await site();
    await setApp(id, enabled, notify);
    await seedMessage(id, 1, { time: NOW - 1000 });
    outbox.length = 0;

    await runCron();

    expect(outbox).toEqual([]);
    expect(await notices()).toEqual([]);
  });

  it('sends nothing for read messages, old messages or a site with no messages', async () => {
    const { id } = await site();
    await seedMessage(id, 1, { time: NOW - 1000, status: 'read' });
    await seedMessage(id, 2, { time: NOW - (LIMITS.contactNoticeWindowDays + 1) * DAY });
    outbox.length = 0;

    await runCron();

    expect(outbox).toEqual([]);
  });

  it('keeps each site to its own owner', async () => {
    const one = await site();
    const two = await site('bob@example.com', 'outra');
    await seedMessage(one.id, 1, { time: NOW - 1000 });
    await seedMessage(two.id, 2, { time: NOW - 900 });
    await seedMessage(two.id, 3, { time: NOW - 800 });
    outbox.length = 0;

    await runCron();

    const byOwner = Object.fromEntries(outbox.map((mail) => [mail.to, mail.text]));
    expect(Object.keys(byOwner).sort((a, b) => a.localeCompare(b))).toEqual([
      'ana@example.com',
      'bob@example.com',
    ]);
    expect(byOwner['ana@example.com']).toContain(`/admin/${one.id}/mensagens`);
    expect(byOwner['ana@example.com']).not.toContain(two.id);
    expect(byOwner['bob@example.com']).toContain(`/admin/${two.id}/mensagens`);
  });

  it('gives the slot back when the e-mail fails and tries again in the next run, without leaking the content', async () => {
    const { id } = await site();
    await seedMessage(id, 1, { time: NOW - 1000, answers: secretAnswers });
    outbox.length = 0;
    outside.mailStatus = 500;
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await runCron();

    expect(await notices()).toEqual([]);
    expect(outbox).toEqual([]);
    expect(JSON.stringify(error.mock.calls)).not.toContain(SECRET);
    expect(JSON.stringify(error.mock.calls)).not.toContain('ana@example.com');

    outside.mailStatus = 200;
    await runCron(NOW + 3600_000);

    expect(outbox).toHaveLength(1);
    expect(await notices()).toHaveLength(1);
  });

  it('stays quiet when the day already holds the e-mail limit, and the panel list is not affected', async () => {
    const { id } = await site();
    await seedMessage(id, 1, { time: NOW - 1000 });
    await DB.batch(
      Array.from({ length: LIMITS.emailsBeforeNotices }, (_, index) =>
        DB.prepare("insert into email_log (id, kind, sent_at) values (?, 'login_code', ?)").bind(
          `log-${String(index)}`,
          NOW - 5000,
        ),
      ),
    );
    outbox.length = 0;

    await runCron();

    expect(outbox).toEqual([]);
    expect(await notices()).toEqual([]);
    expect(
      (await DB.prepare('select count(*) as n from form_messages').first<{ n: number }>())?.n,
    ).toBe(1);
  });

  it('frees a claim that nobody finished after an hour', async () => {
    const { id } = await site();
    await seedMessage(id, 1, { time: NOW - 1000 });
    await DB.prepare(
      "insert into site_notices (site_id, day, sent_at, created_at) values (?, '2026-06-10', null, ?)",
    )
      .bind(id, NOW - 2 * 60 * 60 * 1000)
      .run();
    outbox.length = 0;

    await runCron();

    expect(outbox).toHaveLength(1);
  });
});

describe('another tenant', () => {
  it('does not send a notice about a site whose owner has no contact app on', async () => {
    const { other } = await createOtherSiteMember();
    await seedMessage(other.id, 1, { time: NOW - 1000 });
    outbox.length = 0;

    await runCron();

    expect(outbox).toEqual([]);
  });
});

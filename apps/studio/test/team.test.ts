import { consumeDailyLimit } from '@marea/db';
import { sha256Hex } from '@marea/worker-kit';
import { describe, expect, it, vi } from 'vitest';
import {
  createOwnedSite as owner,
  DB,
  errorOf,
  fillEmailLog,
  get,
  outbox,
  outside,
  post,
  postBody,
  signInByCode,
  userId,
  withApp,
} from './setup.ts';

withApp();

const INVITEE = 'bia@example.com';

const teamPath = (siteId: string) => `/editar/${siteId}/equipe`;

const invite = (cookie: string, siteId: string, fields: Record<string, string> = {}) =>
  post(teamPath(siteId), { email: INVITEE, role: 'financeiro', ...fields }, { cookie });

const rows = <T>(query: string) =>
  DB.prepare(query)
    .all<T>()
    .then((result) => result.results);

const invitationLink = () => /\/admin\/convite\/[\w-]+/.exec(outbox.at(-1)?.text ?? '')?.[0] ?? '';

const invited = async () => {
  const { cookie, id } = await owner();
  await invite(cookie, id);
  return { cookie, id, link: invitationLink() };
};

describe('team invitations', () => {
  it('sends the invitation to the address, in the inviter language, with a link', async () => {
    const { cookie, id } = await owner();

    const response = await invite(cookie, id, { email: ' Bia@Example.com ' });

    expect(response.status).toBe(302);
    expect(outbox.at(-1)).toMatchObject({ to: INVITEE });
    expect(invitationLink()).toMatch(/^\/admin\/convite\/[\w-]+$/);
    expect(await rows('select email, role, status, organization_id from invitation')).toEqual([
      { email: INVITEE, role: 'financeiro', status: 'pending', organization_id: id },
    ]);
    expect(await rows("select kind from email_log where kind = 'invitation'")).toHaveLength(1);
  });

  it('lets the invited person into the panel only after signing in with that e-mail', async () => {
    const { id, link } = await invited();
    const guest = await signInByCode(INVITEE);

    const accepted = await get(link, guest);

    expect(accepted.status).toBe(302);
    expect(accepted.headers.get('location')).toBe(`/admin/${id}`);
    expect(await rows("select role from member where role != 'owner'")).toEqual([
      { role: 'financeiro' },
    ]);
    const panel = await get(`/admin/${id}`, guest);
    expect(panel.status).toBe(200);
    expect(await panel.text()).toContain('Loja');
  });

  it('keeps members out of the editor and the team page', async () => {
    const { id, link } = await invited();
    const guest = await signInByCode(INVITEE);
    await get(link, guest);

    expect((await get(`/editar/${id}`, guest)).status).toBe(404);
    expect((await get(teamPath(id), guest)).status).toBe(404);
    expect((await invite(guest, id, { email: 'c@example.com' })).status).toBe(404);
  });

  it('sends a signed-out visitor to sign in and brings them back to the invitation', async () => {
    const { link } = await invited();

    const asked = await get(link);

    expect(asked.status).toBe(302);
    expect(asked.headers.get('location')).toBe('/entrar');
    const remembered = /(__Host-marea\.next=[^;]+)/.exec(
      asked.headers.get('set-cookie') ?? '',
    )?.[1];
    expect(remembered).toContain(link);
    const guest = await signInByCode(INVITEE);
    const home = await get('/', `${guest}; ${remembered ?? ''}`);
    expect(home.status).toBe(302);
    expect(home.headers.get('location')).toBe(link);
  });

  it('refuses a person signed in with another e-mail', async () => {
    const { link } = await invited();
    const stranger = await signInByCode('eva@example.com');

    expect((await get(link, stranger)).status).toBe(404);
    expect(await rows("select id from member where role != 'owner'")).toEqual([]);
  });

  it('repeats the acceptance without error and without a second membership', async () => {
    const { id, link } = await invited();
    const guest = await signInByCode(INVITEE);
    await get(link, guest);

    const again = await get(link, guest);

    expect(again.headers.get('location')).toBe(`/admin/${id}`);
    expect(await rows("select id from member where role != 'owner'")).toHaveLength(1);
  });

  it('cancels a pending invitation so the link stops working', async () => {
    const { cookie, id, link } = await invited();
    const [pending] = await rows<{ id: string }>('select id from invitation');
    await post(teamPath(id), { intent: 'cancel', id: pending?.id ?? '' }, { cookie });
    const guest = await signInByCode(INVITEE);

    expect((await get(link, guest)).status).toBe(404);
    expect(await rows("select id from member where role != 'owner'")).toEqual([]);
  });

  it('removes a member, never the owner, and the panel closes for them', async () => {
    const { cookie, id, link } = await invited();
    const guest = await signInByCode(INVITEE);
    await get(link, guest);
    const members = await rows<{ id: string; role: string }>('select id, role from member');
    const owned = members.find((entry) => entry.role === 'owner');
    const guestRow = members.find((entry) => entry.role !== 'owner');

    await post(teamPath(id), { intent: 'remove', id: owned?.id ?? '' }, { cookie });
    expect(await rows('select id from member')).toHaveLength(2);
    await post(teamPath(id), { intent: 'remove', id: guestRow?.id ?? '' }, { cookie });

    expect(await rows('select id from member')).toHaveLength(1);
    expect((await get(`/admin/${id}`, guest)).status).toBe(404);
  });

  it('asks for a recent sign-in to invite, cancel or remove and changes nothing', async () => {
    const { cookie, id, link } = await invited();
    const guest = await signInByCode(INVITEE);
    await get(link, guest);
    await invite(cookie, id, { email: 'caio@example.com' });
    const members = await rows<{ id: string; role: string }>(
      "select id, role from member where role != 'owner'",
    );
    const invitations = await rows<{ id: string; status: string }>(
      'select id, status from invitation order by id',
    );
    const [pending] = await rows<{ id: string }>(
      "select id from invitation where status = 'pending'",
    );
    const [first] = members;
    const sent = outbox.length;
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 16 * 60_000);

    const attempts = [
      invite(cookie, id, { email: 'dani@example.com' }),
      post(teamPath(id), { intent: 'cancel', id: pending?.id ?? '' }, { cookie }),
      post(teamPath(id), { intent: 'remove', id: first?.id ?? '' }, { cookie }),
    ];

    for (const response of await Promise.all(attempts)) {
      expect(response.headers.get('location')).toBe('/entrar?reauth=1');
      expect(response.headers.get('x-remix-reload-document')).toBe('true');
      expect(response.headers.get('set-cookie')).toContain(`__Host-marea.next=${teamPath(id)};`);
    }
    const remembered = `${cookie}; __Host-marea.next=${teamPath(id)}`;
    expect((await get('/', remembered)).headers.get('location')).toBe(teamPath(id));
    expect(outbox).toHaveLength(sent);
    expect(await rows("select id, role from member where role != 'owner'")).toEqual(members);
    expect(await rows('select id, status from invitation order by id')).toEqual(invitations);
    expect((await get(teamPath(id), cookie)).status).toBe(200);
  });

  it('answers NOT_FOUND to another owner and writes nothing', async () => {
    const { id } = await owner();
    const other = await signInByCode('eva@example.com');

    expect((await invite(other, id)).status).toBe(404);
    expect((await get(teamPath(id), other)).status).toBe(404);
    expect(await rows('select id from invitation')).toEqual([]);
  });

  it('rejects an invalid e-mail, an unknown role and an invitation to oneself', async () => {
    const { cookie, id } = await owner();

    expect(await errorOf(await invite(cookie, id, { email: 'not-an-email' }))).toBe(
      'request.invalid',
    );
    expect(await errorOf(await invite(cookie, id, { role: 'owner' }))).toBe('request.invalid');
    expect(await errorOf(await invite(cookie, id, { email: 'ana@example.com' }))).toBe(
      'team.already_member',
    );
    expect(await rows('select id from invitation')).toEqual([]);
  });

  it('refuses beyond the daily e-mail limit and keeps nothing', async () => {
    const { cookie, id } = await owner();
    await fillEmailLog(70);

    const response = await invite(cookie, id);

    expect(await errorOf(response)).toBe('team.daily_limit');
    expect(await rows('select id from invitation')).toEqual([]);
  });

  it('cancels the invitation and frees the slot when the e-mail cannot be sent', async () => {
    const { cookie, id } = await owner();
    outside.mailStatus = 500;
    const before = (await rows('select id from email_log')).length;

    const response = await invite(cookie, id);

    expect(await errorOf(response)).toBe('team.send_failed');
    expect(await rows("select id from invitation where status = 'pending'")).toEqual([]);
    expect(await rows('select id from email_log')).toHaveLength(before);
  });

  it('a second invitation to the same address replaces the first', async () => {
    const { cookie, id } = await owner();
    await invite(cookie, id);
    await invite(cookie, id, { role: 'equipe' });

    expect(await rows("select role from invitation where status = 'pending'")).toEqual([
      { role: 'equipe' },
    ]);
  });

  it('refuses to invite while the site name holds a web address, until the site is renamed', async () => {
    const { cookie, id } = await owner();
    await invite(cookie, id, { email: 'first@example.com' });
    await DB.prepare("update sites set name = 'Bank alert: confirm at evil.example'").run();
    outbox.length = 0;
    const before = await rows('select id from email_log');

    const response = await invite(cookie, id);

    expect(await errorOf(response)).toBe('team.name_has_link');
    expect(await rows("select id from invitation where email = 'bia@example.com'")).toEqual([]);
    expect(outbox).toEqual([]);
    expect(await rows('select id from email_log')).toEqual(before);

    const renamed = await postBody(
      `/renomear/${id}`,
      cookie,
      JSON.stringify({ name: 'Loja Nova' }),
    );
    expect(renamed.status).toBe(200);
    expect((await invite(cookie, id)).status).toBe(302);
    expect(outbox.at(-1)).toMatchObject({ to: INVITEE });
    expect(outbox.at(-1)?.subject).toContain('Loja Nova');
  });

  it('keeps the organization name in step with a rename', async () => {
    const { cookie, id } = await owner();
    await invite(cookie, id);

    await postBody(`/renomear/${id}`, cookie, JSON.stringify({ name: 'Padaria' }));

    expect(await rows('select name from organization')).toEqual([{ name: 'Padaria' }]);
  });

  it('leaves an inviter name that holds a web address out of the e-mail', async () => {
    const { cookie, id } = await owner();
    await DB.prepare("update user set name = 'support@evil.example'").run();
    outbox.length = 0;

    const response = await invite(cookie, id);

    expect(response.status).toBe(302);
    expect(outbox.at(-1)).toMatchObject({ to: INVITEE });
    expect(outbox.at(-1)?.subject).not.toContain('evil.example');
    expect(outbox.at(-1)?.text).not.toContain('evil.example');
  });

  it.each(['', '\u200B', ' \u2060 '])(
    'names the inviter by a neutral word when the account name is empty or invisible',
    async (name) => {
      const { cookie, id } = await owner();
      await DB.prepare('update user set name = ?').bind(name).run();
      outbox.length = 0;

      expect((await invite(cookie, id)).status).toBe(302);

      expect(outbox.at(-1)?.text).toMatch(/^(Someone|Alguém|Alguien)/);
    },
  );

  it('caps invitations per owner at ten a day across all of the owner sites', async () => {
    const { cookie, id } = await owner();
    await post('/?index', { name: 'Second', slug: 'segunda' }, { cookie });
    const second = (
      await DB.prepare("select id from sites where slug = 'segunda'").first<{ id: string }>()
    )?.id;
    const sites = [id, second ?? ''];
    for (let index = 0; index < 10; index += 1) {
      await invite(cookie, sites[index % 2] ?? '', { email: `p${String(index)}@example.com` });
    }
    outbox.length = 0;

    const over = await invite(cookie, id, { email: 'p10@example.com' });

    expect(await errorOf(over)).toBe('team.daily_limit');
    expect(await rows('select id from invitation')).toHaveLength(10);
    expect(outbox).toEqual([]);
    const other = await owner('bob@example.com', 'outra');
    expect((await invite(other.cookie, other.id, { email: 'p10@example.com' })).status).toBe(302);
  });

  it('caps invitations per owner and recipient at two a day without blocking other owners', async () => {
    const { cookie, id } = await owner();
    const bob = await owner('bob@example.com', 'outra');
    await invite(cookie, id);
    await invite(cookie, id, { role: 'equipe' });
    outbox.length = 0;

    const over = await invite(cookie, id);

    expect(await errorOf(over)).toBe('team.daily_limit');
    expect(outbox).toEqual([]);
    expect(await rows("select count from auth_limits where key like 'team:invite:to:%'")).toEqual([
      { count: 2 },
    ]);
    expect((await invite(bob.cookie, bob.id)).status).toBe(302);
    expect(outbox).toEqual([expect.objectContaining({ to: INVITEE })]);
    expect((await invite(cookie, id, { email: 'other@example.com' })).status).toBe(302);
  });

  it('caps invitations per recipient at five a day across owners and keeps the pair allowance', async () => {
    const { cookie, id } = await owner();
    const bob = await owner('bob@example.com', 'outra');
    const hash = await sha256Hex(INVITEE);
    for (let index = 0; index < 5; index += 1) {
      await consumeDailyLimit(DB, {
        key: `team:invite:to:${hash}`,
        max: 5,
        now: Date.now(),
      });
    }
    outbox.length = 0;

    expect(await errorOf(await invite(bob.cookie, bob.id))).toBe('team.daily_limit');
    expect(await errorOf(await invite(cookie, id))).toBe('team.daily_limit');
    expect(outbox).toEqual([]);
    expect((await invite(cookie, id, { email: 'other@example.com' })).status).toBe(302);
  });

  it('counts the recipient case-insensitively and starts again the next UTC day', async () => {
    const { cookie, id } = await owner();
    await invite(cookie, id, { email: 'BIA@example.com' });
    await invite(cookie, id, { email: 'Bia@Example.com', role: 'equipe' });

    expect(await errorOf(await invite(cookie, id))).toBe('team.daily_limit');

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 25 * 60 * 60 * 1000);
    const fresh = await signInByCode('ana@example.com');
    outbox.length = 0;

    expect((await invite(fresh, id)).status).toBe(302);
    expect(outbox).toEqual([expect.objectContaining({ to: INVITEE })]);
    expect(await rows("select role from invitation where status = 'pending'")).toEqual([
      { role: 'financeiro' },
    ]);
  });

  it('does not spend the recipient allowance when the owner is already at the daily cap', async () => {
    const { cookie, id } = await owner();
    const bob = await owner('bob@example.com', 'outra');
    for (let index = 0; index < 10; index += 1) {
      await consumeDailyLimit(DB, {
        key: `team:invite:owner:${await userId('ana@example.com')}`,
        max: 10,
        now: Date.now(),
      });
    }

    expect(await errorOf(await invite(cookie, id))).toBe('team.daily_limit');
    expect(await errorOf(await invite(cookie, id))).toBe('team.daily_limit');
    expect((await invite(bob.cookie, bob.id)).status).toBe(302);
    expect((await invite(bob.cookie, bob.id, { role: 'equipe' })).status).toBe(302);
  });
});

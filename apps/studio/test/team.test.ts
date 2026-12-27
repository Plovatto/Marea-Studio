import { describe, expect, it, vi } from 'vitest';
import {
  createOwnedSite as owner,
  DB,
  errorOf,
  get,
  outbox,
  outside,
  post,
  signInByCode,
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
    const filler = Array.from({ length: 70 }, (_, index) =>
      DB.prepare("insert into email_log (id, kind, sent_at) values (?, 'login_code', ?)").bind(
        `f${String(index)}`,
        Date.now(),
      ),
    );
    await DB.batch(filler);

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
});

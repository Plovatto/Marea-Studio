import { LIMITS } from '@marea/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setupPanel } from './panel-kit.ts';
import {
  messageId,
  messageStatuses,
  NAME_FIELD,
  NOTE_FIELD,
  publish,
  publishedContact,
  seedMessage,
} from './contact-kit.ts';
import { createOtherSiteMember, createOwnedSite, DB, get, post, withApp } from './setup.ts';

withApp();

const ageSession = () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.now() + 16 * 60_000);
};

afterEach(() => {
  vi.useRealTimers();
});

const EMPTY = 'No module is on';
const V4 = '3f2b8c1e-5a4d-4e8b-9c7a-1d2e3f4a5b6c';
const LIST = (id: string) => `/admin/${id}/mensagens`;
const ACT = (id: string) => `${LIST(id)}/acao`;

const setup = (json: string | null = publishedContact()) => setupPanel(json);

const where = (response: Response) => response.headers.get('location') ?? '';

const act = (cookie: string, siteId: string, fields: Record<string, string>) =>
  post(ACT(siteId), fields, { cookie });

const mark = (cookie: string, siteId: string, index: number, status: string) =>
  act(cookie, siteId, { action: 'mark', messageId: messageId(index), status });

const remove = (cookie: string, siteId: string, index: number, confirm = 'yes') =>
  act(cookie, siteId, { action: 'delete', messageId: messageId(index), confirm });

describe('messages module', () => {
  it('shows the menu, the card and the list to the owner and the team, with labels and answers', async () => {
    const { cookie, id, team } = await setup();
    await seedMessage(id, 1, { time: Date.UTC(2026, 0, 2, 15, 30) });
    await seedMessage(id, 2, { status: 'read' });

    for (const who of [cookie, team]) {
      const home = await (await get(`/admin/${id}`, who)).text();
      const list = await get(LIST(id), who);
      const html = await list.text();

      expect(home.match(/id="card-contact"/g)).toHaveLength(1);
      expect(home).toContain(LIST(id));
      expect(list.status).toBe(200);
      expect(html).toContain('Your name');
      expect(html).toContain('Ana');
      expect(html).toContain('Hello');
      expect(html).toContain('Jan 2, 2026');
      expect(html).toContain(`${String(LIMITS.contactRetentionDays)} days`);
    }
  });

  it('counts new and stored messages on the home card', async () => {
    const { cookie, id } = await setup();
    await seedMessage(id, 1);
    await seedMessage(id, 2);
    await seedMessage(id, 3, { status: 'handled' });

    const html = await (await get(`/admin/${id}`, cookie)).text();

    expect(html).toMatch(/New messages<\/dt><dd[^>]*>2</);
    expect(html).toMatch(/Stored messages<\/dt><dd[^>]*>3</);
  });

  it('hides the module from finance and from a site without the app', async () => {
    const { cookie, id, finance } = await setup();
    await seedMessage(id, 1);

    expect((await get(LIST(id), finance)).status).toBe(404);
    expect(await (await get(`/admin/${id}`, finance)).text()).not.toContain('id="card-contact"');
    expect((await mark(finance, id, 1, 'read')).status).toBe(404);
    expect((await remove(finance, id, 1)).status).toBe(404);

    await publish(id, '{"apps":{},"sections":[]}');
    await DB.prepare('delete from form_messages').run();
    expect((await get(LIST(id), cookie)).status).toBe(404);
    expect(await (await get(`/admin/${id}`, cookie)).text()).toContain(EMPTY);
  });

  it('keeps the module while messages exist even if the app is off, and shows removed fields', async () => {
    const { cookie, id } = await setup(publishedContact(false));
    await seedMessage(id, 1);

    const html = await (await get(LIST(id), cookie)).text();

    expect((await get(`/admin/${id}`, cookie)).status).toBe(200);
    expect(html).toContain('Removed field');
    expect(html).toContain('Ana');
  });

  it('takes the labels from the draft when the published copy no longer has the form', async () => {
    const { cookie, id } = await setup(publishedContact(false));
    const draft = JSON.parse(publishedContact()) as {
      apps: { contact_form: object };
      sections: object;
    };
    await DB.prepare(
      "update site_drafts set json = json_set(json, '$.apps.contact_form', json(?), '$.sections', json(?)) where site_id = ?",
    )
      .bind(JSON.stringify(draft.apps.contact_form), JSON.stringify(draft.sections), id)
      .run();
    await seedMessage(id, 1);

    const html = await (await get(LIST(id), cookie)).text();

    expect(html).toContain('Your name');
    expect(html).not.toContain('Removed field');
  });

  it('shows the empty list', async () => {
    const { cookie, id } = await setup();

    expect(await (await get(LIST(id), cookie)).text()).toContain('No messages yet.');
  });

  it('shows long text and emoji as text and never as markup', async () => {
    const { cookie, id } = await setup();
    const note = `<script>alert(1)</script> ${'word '.repeat(300)}\u{1F600}`;
    await seedMessage(id, 1, { answers: { [NAME_FIELD]: 'Zo\u00E9', [NOTE_FIELD]: note } });

    const html = await (await get(LIST(id), cookie)).text();

    expect(html).not.toContain('<script>alert');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('\u{1F600}');
    expect(html).toContain('Zo\u00E9');
  });

  it('survives a stored answer that is not valid JSON', async () => {
    const { cookie, id } = await setup();
    await seedMessage(id, 1);
    await DB.prepare("update form_messages set answers = 'not json'").run();

    expect((await get(LIST(id), cookie)).status).toBe(200);
  });

  it('pages 20 at a time, newest first, with a link to the older ones', async () => {
    const { cookie, id } = await setup();
    for (let index = 1; index <= LIMITS.contactPageSize + 3; index += 1) {
      await seedMessage(id, index, {
        answers: { [NAME_FIELD]: `Person${String(index).padStart(3, '0')}` },
      });
    }

    const shown = />Person\d{3}</g;
    const first = await (await get(LIST(id), cookie)).text();
    const cursor = /antes=([\w-]+)/.exec(first)?.[1] ?? '';
    const second = await (await get(`${LIST(id)}?antes=${cursor}`, cookie)).text();

    expect(first.match(shown)).toHaveLength(LIMITS.contactPageSize);
    expect(first).toContain('Person023');
    expect(first).not.toContain('Person003');
    expect(second.match(shown)).toEqual(['>Person003<', '>Person002<', '>Person001<']);
    expect(second).not.toContain('antes=');
  });

  it('ignores a malformed page cursor', async () => {
    const { cookie, id } = await setup();
    await seedMessage(id, 1);

    for (const cursor of ['x', "'; drop table form_messages; --", messageId(99).toUpperCase()]) {
      expect((await get(`${LIST(id)}?antes=${encodeURIComponent(cursor)}`, cookie)).status).toBe(
        200,
      );
    }
  });

  it('sends an emptied older page back to the first page', async () => {
    const { cookie, id } = await setup();
    await seedMessage(id, 1);

    const response = await get(`${LIST(id)}?antes=${messageId(1)}`, cookie);

    expect(response.status).toBe(302);
    expect(where(response)).toBe(LIST(id));
  });

  it.each([V4, 'not-an-id'])('ignores the cursor %s that is not a message id', async (cursor) => {
    const { cookie, id } = await setup();
    await seedMessage(id, 1);

    expect((await get(`${LIST(id)}?antes=${cursor}`, cookie)).status).toBe(200);
  });

  it('answers 404 to a member of another site and never shows its messages', async () => {
    const { id } = await setup();
    const { intruder } = await createOtherSiteMember();
    await seedMessage(id, 1);

    expect((await get(LIST(id), intruder)).status).toBe(404);
    expect((await get(LIST(id))).status).not.toBe(200);
  });
});

describe('message actions', () => {
  it('moves a message from new to read to handled and answers back to the list', async () => {
    const { cookie, id } = await setup();
    await seedMessage(id, 1);

    const read = await mark(cookie, id, 1, 'read');
    expect(where(read)).toContain(`${LIST(id)}?feito=1`);
    expect((await messageStatuses())[0]?.status).toBe('read');

    await mark(cookie, id, 1, 'handled');
    expect((await messageStatuses())[0]?.status).toBe('handled');
  });

  it('applies a repeated action once, and never goes back', async () => {
    const { cookie, id } = await setup();
    await seedMessage(id, 1);

    await mark(cookie, id, 1, 'handled');
    const again = await mark(cookie, id, 1, 'handled');
    const back = await mark(cookie, id, 1, 'read');

    expect(where(again)).toContain('feito=1');
    expect(where(back)).toContain('feito=1');
    expect((await messageStatuses())[0]?.status).toBe('handled');
  });

  it('lets the team act as well', async () => {
    const { id, team } = await setup();
    await seedMessage(id, 1);

    expect(where(await mark(team, id, 1, 'read'))).toContain('feito=1');
    expect(where(await remove(team, id, 1))).toContain('feito=1');
    expect(await messageStatuses()).toEqual([]);
  });

  it('goes home when deleting the last message closes the module', async () => {
    const { cookie, id } = await setup(publishedContact(false));
    await seedMessage(id, 1);

    const response = await remove(cookie, id, 1);
    const home = await get(where(response).replace(/\?.*/, ''), cookie);

    expect(where(response)).toBe(`/admin/${id}?feito=1`);
    expect(home.status).toBe(200);
    expect(await home.text()).toContain(EMPTY);
    expect((await get(LIST(id), cookie)).status).toBe(404);
  });

  it('stays on the list while the module is still open', async () => {
    const { cookie, id } = await setup();
    await seedMessage(id, 1);

    expect(where(await remove(cookie, id, 1))).toContain(`${LIST(id)}?feito=1`);
  });

  it('refuses a message id that is not a version 7 id without failing', async () => {
    const { cookie, id } = await setup();
    await seedMessage(id, 1);

    const marked = await act(cookie, id, { action: 'mark', messageId: V4, status: 'read' });
    const deleted = await act(cookie, id, { action: 'delete', messageId: V4, confirm: 'yes' });

    expect(where(marked)).toContain('erro=request.invalid');
    expect(where(deleted)).toContain('erro=request.invalid');
  });

  it('deletes only with the confirmation', async () => {
    const { cookie, id } = await setup();
    await seedMessage(id, 1);

    const refused = await act(cookie, id, { action: 'delete', messageId: messageId(1) });
    const unchecked = await remove(cookie, id, 1, 'no');

    expect(where(refused)).toContain('erro=request.invalid');
    expect(where(unchecked)).toContain('erro=request.invalid');
    expect(await messageStatuses()).toHaveLength(1);
    expect(where(await remove(cookie, id, 1))).toContain('feito=1');
    expect(await messageStatuses()).toEqual([]);
  });

  it.each([
    { action: 'mark', status: 'read' },
    { action: 'mark', messageId: 'x', status: 'read' },
    { action: 'mark', messageId: messageId(1), status: 'new' },
    { action: 'explode', messageId: messageId(1) },
    { messageId: messageId(1) },
  ])('refuses the invalid input %j with its own code and changes nothing', async (fields) => {
    const { cookie, id } = await setup();
    await seedMessage(id, 1);

    expect(where(await act(cookie, id, fields))).toContain('erro=request.invalid');
    expect((await messageStatuses())[0]?.status).toBe('new');
  });

  it('answers 404 for a missing message, and for the message of another site', async () => {
    const { cookie, id } = await setup();
    const { other, intruder } = await createOtherSiteMember();
    await publish(other.id);
    await seedMessage(other.id, 1);

    expect((await mark(cookie, id, 1, 'read')).status).toBe(404);
    expect((await remove(cookie, id, 1)).status).toBe(404);
    expect((await mark(cookie, id, 7, 'read')).status).toBe(404);
    expect((await mark(intruder, id, 1, 'read')).status).toBe(404);
    expect((await remove(intruder, id, 1)).status).toBe(404);
    expect(await messageStatuses(other.id)).toEqual([{ id: messageId(1), status: 'new' }]);
  });

  it('refuses a stranger and an anonymous visitor', async () => {
    const { id } = await setup();
    await seedMessage(id, 1);
    const stranger = (await createOwnedSite('zed@example.com', 'zed-site')).cookie;

    expect((await mark(stranger, id, 1, 'read')).status).toBe(404);
    expect((await mark('', id, 1, 'read')).status).not.toBe(200);
    expect((await messageStatuses())[0]?.status).toBe('new');
  });

  it('keeps the page cursor when it goes back to the list', async () => {
    const { cookie, id } = await setup();
    await seedMessage(id, 1);
    const cursor = messageId(5);

    const response = await act(cookie, id, {
      action: 'mark',
      messageId: messageId(1),
      status: 'read',
      antes: cursor,
    });
    const junk = await act(cookie, id, {
      action: 'mark',
      messageId: messageId(1),
      status: 'read',
      antes: 'x',
    });

    expect(where(response)).toContain(`antes=${cursor}`);
    expect(where(junk)).not.toContain('antes=');
  });
});

describe('recent sign-in for destructive message actions', () => {
  it('sends an old session back to sign in and keeps the message', async () => {
    const { cookie, id } = await setup();
    await seedMessage(id, 1);
    ageSession();

    const response = await remove(cookie, id, 1);

    expect(response.status).toBe(302);
    expect(where(response)).toBe('/entrar?reauth=1');
    expect(await messageStatuses()).toHaveLength(1);
  });

  it('still lets an old session mark a message', async () => {
    const { cookie, id } = await setup();
    await seedMessage(id, 1);
    ageSession();

    expect(where(await mark(cookie, id, 1, 'read'))).toBe(`${LIST(id)}?feito=1`);
    expect((await messageStatuses())[0]?.status).toBe('read');
  });

  it('asks a stranger for nothing and still answers 404 on a fresh session', async () => {
    const { id } = await setup();
    await seedMessage(id, 1);
    const { intruder } = await createOtherSiteMember();

    expect((await remove(intruder, id, 1)).status).toBe(404);
    expect(await messageStatuses()).toHaveLength(1);
  });
});

import { restoreSite, suspendSite } from '@marea/db';
import { LIMITS } from '@marea/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messageId } from './contact-kit.ts';
import { createOtherSiteMember, DB, get, post, withApp } from './setup.ts';
import { setupPanel } from './panel-kit.ts';
import { publishPage } from './visitor-kit.ts';

withApp();

const V4 = '3f2b8c1e-5a4d-4e8b-9c7a-1d2e3f4a5b6c';
const LIST = (id: string) => `/admin/${id}/lista`;
const ACT = (id: string) => `${LIST(id)}/acao`;
const CSV = (id: string) => `${LIST(id)}/baixar`;
const MINUTE = 60_000;

const ageSession = () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.now() + 16 * MINUTE);
};

const published = (enabled = true) =>
  JSON.stringify({
    apps: { mailing_list: { enabled, config: { sectionId: 'newslettr01' } } },
    sections: [],
  });

const setup = (json: string | null = published()) => setupPanel(json);

interface Seed {
  time?: number;
  email?: string;
  consent?: string;
}

const seed = (siteId: string, index: number, { time = 1_000_000, email, consent }: Seed = {}) =>
  DB.prepare(
    `insert into mailing_contacts (id, site_id, request_id, email, consent_text, consent_version, consented_at)
     values (?, ?, ?, ?, ?, '0123456789abcdef', ?)`,
  )
    .bind(
      messageId(index, time),
      siteId,
      `request-${String(index).padStart(8, '0')}`,
      email ?? `person${String(index)}@example.test`,
      consent ?? 'I agree to receive e-mails.',
      time,
    )
    .run();

const remaining = async () =>
  (await DB.prepare('select email from mailing_contacts order by id').all<{ email: string }>())
    .results;

const where = (response: Response) => response.headers.get('location') ?? '';

const remove = (cookie: string, siteId: string, id: string, confirm = 'yes') =>
  post(ACT(siteId), { action: 'delete', contactId: id, confirm }, { cookie });

afterEach(() => {
  vi.useRealTimers();
});

describe('mailing list module', () => {
  it('shows the menu, the card and the list to the owner and the team, with e-mail and moment', async () => {
    const { cookie, id, team } = await setup();
    await seed(id, 1, { time: Date.UTC(2026, 0, 2, 15, 30), email: 'ana@example.test' });

    for (const who of [cookie, team]) {
      const home = await (await get(`/admin/${id}`, who)).text();
      const page = await get(LIST(id), who);
      const html = await page.text();

      expect(home.match(/id="card-mailing"/g)).toHaveLength(1);
      expect(home).toContain(LIST(id));
      expect(page.status).toBe(200);
      expect(html).toContain('ana@example.test');
      expect(html).toContain('Jan 2, 2026');
      expect(html).toContain(CSV(id));
      expect(html).not.toMatch(/<a[^>]*download/u);
      expect(html).toContain('Marea does not send e-mails to this list');
      expect(html).toContain(String(LIMITS.newsletterContacts));
    }
  });

  it('counts the people on the home card', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1);
    await seed(id, 2);

    const html = await (await get(`/admin/${id}`, cookie)).text();

    expect(html).toMatch(/People on the list<\/dt><dd[^>]*>2</);
  });

  it.each([
    [LIMITS.panelHomeCount, '100'],
    [LIMITS.panelHomeCount + 1, '100\\+'],
    [LIMITS.panelHomeCount + 20, '100\\+'],
  ])('shows %s people on the home card as %s', async (total, shown) => {
    const { cookie, id } = await setup();
    await DB.prepare(
      `with recursive n(i) as (select 1 union all select i + 1 from n where i < ?)
       insert into mailing_contacts (id, site_id, request_id, email, consent_text, consent_version, consented_at)
       select printf('01890000-0000-7000-8000-%012d', i), ?, printf('seeded-%010d', i),
         'p' || i || '@example.test', 'Yes', '0123456789abcdef', 1 from n`,
    )
      .bind(total, id)
      .run();

    const html = await (await get(`/admin/${id}`, cookie)).text();

    expect(html).toMatch(new RegExp(`People on the list</dt><dd[^>]*>${shown}<`, 'u'));
  });

  it('hides the module from finance and from a site without the app', async () => {
    const { cookie, id, finance } = await setup();
    await seed(id, 1);

    expect((await get(LIST(id), finance)).status).toBe(404);
    expect((await get(CSV(id), finance)).status).toBe(404);
    expect((await remove(finance, id, messageId(1))).status).toBe(404);
    expect(await (await get(`/admin/${id}`, finance)).text()).not.toContain('id="card-mailing"');

    await publishPage(id, '{"apps":{},"sections":[]}');
    await DB.prepare('delete from mailing_contacts').run();
    expect((await get(LIST(id), cookie)).status).toBe(404);
    expect((await get(CSV(id), cookie)).status).toBe(404);
  });

  it('keeps the module while people are on the list even if the app is off', async () => {
    const { cookie, id } = await setup(published(false));
    await seed(id, 1);

    const page = await get(LIST(id), cookie);

    expect(page.status).toBe(200);
    expect(await page.text()).toContain('person1@example.test');
  });

  it('shows the empty list without a download link', async () => {
    const { cookie, id } = await setup();

    const html = await (await get(LIST(id), cookie)).text();

    expect(html).toContain('Nobody has signed up yet.');
    expect(html).not.toContain(CSV(id));
  });

  it('pages 50 at a time, newest first, with a link to the older ones', async () => {
    const { cookie, id } = await setup();
    for (let index = 1; index <= LIMITS.newsletterPageSize + 5; index += 1) {
      await seed(id, index, { time: 1_000_000 + index * 1000 });
    }

    const first = await (await get(LIST(id), cookie)).text();
    const next = /href="([^"]*antes=[^"]+)"/.exec(first)?.[1] ?? '';
    const second = await (await get(next.replaceAll('&amp;', '&'), cookie)).text();

    expect(first).toContain('person55@example.test');
    expect(first).not.toContain('person5@example.test<');
    expect(first.match(/name="contactId"/g)).toHaveLength(LIMITS.newsletterPageSize);
    expect(second.match(/name="contactId"/g)).toHaveLength(5);
    expect(second).toContain('person1@example.test');
  });

  it('ignores a cursor that is malformed or not a version 7 id', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1);

    for (const cursor of ['nope', V4, V4.toUpperCase()]) {
      const page = await get(`${LIST(id)}?antes=${cursor}`, cookie);

      expect(page.status).toBe(200);
      expect(await page.text()).toContain('person1@example.test');
    }
  });

  it('sends an emptied older page back to the first page', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1);

    const page = await get(`${LIST(id)}?antes=${messageId(1)}`, cookie);

    expect(page.status).toBe(302);
    expect(where(page)).toBe(LIST(id));
  });

  it('answers 404 to a member of another site and never shows its list', async () => {
    const { id } = await setup();
    await seed(id, 1);
    const { intruder, other } = await createOtherSiteMember();

    expect((await get(LIST(id), intruder)).status).toBe(404);
    expect((await get(LIST(id), other.cookie)).status).toBe(404);
    expect((await get(CSV(id), other.cookie)).status).toBe(404);
  });
});

describe('removing one person', () => {
  it('deletes only that person, with the confirmation, and answers back to the list', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1);
    await seed(id, 2);

    const refused = await remove(cookie, id, messageId(1), 'no');
    const done = await remove(cookie, id, messageId(1));

    expect(where(refused)).toContain('erro=request.invalid');
    expect(where(done)).toBe(`${LIST(id)}?feito=1`);
    expect((await remaining()).map((row) => row.email)).toEqual(['person2@example.test']);
  });

  it('keeps the list untouched while the site is suspended and deletes again after a restore', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1);
    await suspendSite(DB, id, 1);

    const blocked = await remove(cookie, id, messageId(1));
    expect(where(blocked)).toContain('erro=site.suspended');
    expect(await remaining()).toHaveLength(1);

    await restoreSite(DB, id);
    await remove(cookie, id, messageId(1));
    expect(await remaining()).toHaveLength(0);
  });

  it('lets the team remove as well', async () => {
    const { id, team } = await setup();
    await seed(id, 1);

    expect(where(await remove(team, id, messageId(1)))).toBe(`${LIST(id)}?feito=1`);
    expect(await remaining()).toEqual([]);
  });

  it('answers 404 for the same person the second time', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1);
    await remove(cookie, id, messageId(1));

    expect((await remove(cookie, id, messageId(1))).status).toBe(404);
  });

  it('answers 404 for a person of another site and keeps that person', async () => {
    const { cookie, id } = await setup();
    const { other } = await createOtherSiteMember();
    await seed(other.id, 7);

    expect((await remove(cookie, id, messageId(7))).status).toBe(404);
    expect((await remove(other.cookie, id, messageId(7))).status).toBe(404);
    expect(await remaining()).toHaveLength(1);
  });

  it('refuses an id that is not a version 7 id without failing', async () => {
    const { cookie, id } = await setup();

    for (const bad of [V4, 'nope', '']) {
      const response = await remove(cookie, id, bad);

      expect(response.status).toBe(302);
      expect(where(response)).toContain('erro=request.invalid');
    }
  });

  it('goes home when removing the last person closes the module', async () => {
    const { cookie, id } = await setup(published(false));
    await seed(id, 1);

    const response = await remove(cookie, id, messageId(1));

    expect(where(response)).toBe(`/admin/${id}?feito=1`);
  });

  it('refuses a stranger and an anonymous visitor', async () => {
    const { id } = await setup();
    const { intruder } = await createOtherSiteMember();
    await seed(id, 1);

    expect((await remove(intruder, id, messageId(1))).status).toBe(404);
    expect((await remove('', id, messageId(1))).status).toBe(302);
    expect(await remaining()).toHaveLength(1);
  });

  it('asks for a recent sign-in and keeps the person while the session is old', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1);
    ageSession();

    const response = await remove(cookie, id, messageId(1));

    expect(response.status).toBe(302);
    expect(where(response)).toBe('/entrar?reauth=1');
    expect(await remaining()).toHaveLength(1);
  });

  it('keeps the page cursor when a deletion goes back to the list', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1);
    await seed(id, 2);

    const response = await post(
      ACT(id),
      { action: 'delete', contactId: messageId(2), confirm: 'yes', antes: messageId(9) },
      { cookie },
    );

    expect(where(response)).toBe(`${LIST(id)}?feito=1&antes=${messageId(9)}`);
  });
});

describe('downloading the list as CSV', () => {
  const download = async (cookie: string, id: string) => {
    const response = await get(CSV(id), cookie);
    const text = new TextDecoder('utf-8', { ignoreBOM: true }).decode(await response.arrayBuffer());
    return { response, text };
  };

  it('sends every person of the site as a UTF-8 file that is never cached', async () => {
    const { cookie, id, team } = await setup();
    await seed(id, 1, { email: 'ana@example.test', consent: 'Olá, "ação" 😀' });
    await seed(id, 2, { email: 'bob@example.test', time: Date.UTC(2026, 0, 2, 3, 4, 5) });

    for (const who of [cookie, team]) {
      const { response, text } = await download(who, id);

      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toBe('text/csv; charset=utf-8');
      expect(response.headers.get('content-disposition')).toBe(
        'attachment; filename="mailing-list.csv"',
      );
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(response.headers.get('x-content-type-options')).toBe('nosniff');
      expect(text.startsWith('\uFEFFemail,consented_at,consent_version,consent_text\r\n')).toBe(
        true,
      );
      expect(text).toContain(
        'ana@example.test,1970-01-01T00:16:40.000Z,0123456789abcdef,"Olá, ""ação"" 😀"\r\n',
      );
      expect(text).toContain('bob@example.test,2026-01-02T03:04:05.000Z,');
    }
  });

  it('neutralises cells that a spreadsheet would run as a formula', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1, { email: '-danger@example.test', consent: '=HYPERLINK("http://evil.test")' });
    await seed(id, 2, { email: '+plus@example.test', consent: '@SUM(1)' });
    await seed(id, 3, { email: 'tab@example.test', consent: '\tcmd' });

    const { text } = await download(cookie, id);

    expect(text).toContain("'-danger@example.test,");
    expect(text).toContain(`"'=HYPERLINK(""http://evil.test"")"`);
    expect(text).toContain("'+plus@example.test,");
    expect(text).toContain(",'@SUM(1)");
    expect(text).toContain(",'\tcmd");
    expect(text).not.toMatch(/(^|,)[=+\-@]/m);
  });

  it('has only the header for an app that is on with nobody on the list', async () => {
    const { cookie, id } = await setup();

    const { text } = await download(cookie, id);

    expect(text).toBe('\uFEFFemail,consented_at,consent_version,consent_text\r\n');
  });

  it('never includes people of another site', async () => {
    const { cookie, id } = await setup();
    const { other } = await createOtherSiteMember();
    await seed(id, 1, { email: 'mine@example.test' });
    await seed(other.id, 2, { email: 'theirs@example.test' });

    const { text } = await download(cookie, id);

    expect(text).toContain('mine@example.test');
    expect(text).not.toContain('theirs@example.test');
  });

  it('sends a full list of 2,000 people', async () => {
    const { cookie, id } = await setup();
    await DB.prepare(
      `with recursive n(i) as (select 0 union all select i + 1 from n where i < ?)
       insert into mailing_contacts (id, site_id, request_id, email, consent_text, consent_version, consented_at)
       select '01890000-0000-7000-8000-' || printf('%012d', i), ?, 'old-request-' || printf('%08d', i),
         'p' || i || '@example.test', 'text', '0123456789abcdef', 1
       from n`,
    )
      .bind(LIMITS.newsletterContacts - 1, id)
      .run();

    const { text } = await download(cookie, id);

    expect(text.split('\r\n')).toHaveLength(LIMITS.newsletterContacts + 2);
  });

  it('asks for a recent sign-in and sends nothing else', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1);
    ageSession();

    const response = await get(CSV(id), cookie);

    expect(response.status).toBe(302);
    expect(where(response)).toBe('/entrar?reauth=1');
    expect(response.headers.get('set-cookie')).toContain(`__Host-marea.next=${CSV(id)}`);
    expect(await response.text()).not.toContain('person1@example.test');
  });

  it('sends an anonymous visitor to sign in', async () => {
    const { id } = await setup();
    await seed(id, 1);

    const response = await get(CSV(id));

    expect(response.status).toBe(302);
    expect(await response.text()).not.toContain('person1@example.test');
  });
});

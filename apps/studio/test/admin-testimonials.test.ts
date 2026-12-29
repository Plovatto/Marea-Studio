import { LIMITS } from '@marea/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messageId } from './contact-kit.ts';
import { actionAt, setupPanel, where } from './panel-kit.ts';
import { createOtherSiteMember, DB, get, withApp } from './setup.ts';
import { publishPage } from './visitor-kit.ts';

withApp();

const ageSession = () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.now() + 16 * 60_000);
};

const V4 = '3f2b8c1e-5a4d-4e8b-9c7a-1d2e3f4a5b6c';
const PAGE = (id: string) => `/admin/${id}/depoimentos`;
const ACT = (id: string) => `${PAGE(id)}/acao`;

const published = (enabled = true) =>
  JSON.stringify({
    apps: { testimonial_requests: { enabled, config: { sectionId: 'testimsec01' } } },
    sections: [],
  });

const setup = (json: string | null = published()) => setupPanel(json);

interface Seed {
  status?: string;
  author?: string;
  role?: string;
  text?: string;
  showName?: number;
  time?: number;
}

const seed = (
  siteId: string,
  index: number,
  { status = 'pending', author, role = '', text, showName = 1, time = 1_000_000 }: Seed = {},
) =>
  DB.prepare(
    `insert into testimonial_submissions
      (id, site_id, request_id, status, author, role, text, show_name, lang, consent_version, consent_text, created_at, updated_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, 'en', '0123456789abcdef', 'q', ?, ?)`,
  )
    .bind(
      messageId(index, time),
      siteId,
      `request-${String(index).padStart(8, '0')}`,
      status,
      author ?? `Person ${String(index)}`,
      role,
      text ?? `Words of person ${String(index)}`,
      showName,
      time,
      time,
    )
    .run();

const statusOf = async (index: number) =>
  (
    await DB.prepare('select status from testimonial_submissions where id = ?')
      .bind(messageId(index))
      .first<{ status: string }>()
  )?.status;

const act = actionAt(ACT);

const decide = (cookie: string, siteId: string, action: string, index: number, extra = {}) =>
  act(cookie, siteId, { action, testimonialId: messageId(index), ...extra });

afterEach(() => {
  vi.useRealTimers();
});

describe('testimonials module', () => {
  it('shows the menu, the card and the list to the owner and the team', async () => {
    const { cookie, id, team } = await setup();
    await seed(id, 1, { author: 'Ana', role: 'Owner', time: Date.UTC(2026, 0, 2, 15, 30) });
    await seed(id, 2, { status: 'approved', showName: 0 });

    for (const who of [cookie, team]) {
      const home = await (await get(`/admin/${id}`, who)).text();
      const page = await get(PAGE(id), who);
      const html = await page.text();

      expect(home.match(/id="card-testimonials"/g)).toHaveLength(1);
      expect(home).toContain(PAGE(id));
      expect(page.status).toBe(200);
      expect(html).toContain('Ana');
      expect(html).toContain('Owner');
      expect(html).toContain('Jan 2, 2026');
      expect(html).toContain('Waiting for approval: 1');
      expect(html).toContain('Prefers to stay anonymous');
    }
  });

  it('hides the module from finance and from a site without the app', async () => {
    const { cookie, id, finance } = await setup();
    await seed(id, 1);

    expect((await get(PAGE(id), finance)).status).toBe(404);
    expect((await decide(finance, id, 'approve', 1)).status).toBe(404);
    expect(await (await get(`/admin/${id}`, finance)).text()).not.toContain(
      'id="card-testimonials"',
    );
    expect(await statusOf(1)).toBe('pending');

    await publishPage(id, '{"apps":{},"sections":[]}');
    await DB.prepare('delete from testimonial_submissions').run();
    expect((await get(PAGE(id), cookie)).status).toBe(404);
  });

  it('keeps the module while testimonials exist even if the app is off', async () => {
    const { cookie, id } = await setup(published(false));
    await seed(id, 1, { author: 'Ana' });

    const page = await get(PAGE(id), cookie);

    expect(page.status).toBe(200);
    expect(await page.text()).toContain('Ana');
  });

  it('shows the empty state', async () => {
    const { cookie, id } = await setup();

    expect(await (await get(PAGE(id), cookie)).text()).toContain(
      'Nobody has sent a testimonial yet.',
    );
  });

  it('pages 20 at a time, newest first, and ignores a cursor that is not a version 7 id', async () => {
    const { cookie, id } = await setup();
    for (let index = 1; index <= LIMITS.testimonialPageSize + 3; index += 1) {
      await seed(id, index, { time: 1_000_000 + index * 1000 });
    }

    const first = await (await get(PAGE(id), cookie)).text();
    const next = /href="([^"]*antes=[^"]+)"/.exec(first)?.[1] ?? '';
    const second = await (await get(next.replaceAll('&amp;', '&'), cookie)).text();

    expect(first).toContain('Person 23<');
    expect(first).not.toContain('Person 3<');
    expect(second).toContain('Person 1<');
    for (const cursor of ['nope', V4, V4.toUpperCase()]) {
      const page = await get(`${PAGE(id)}?antes=${cursor}`, cookie);

      expect(page.status).toBe(200);
    }
  });

  it('answers 404 to a member of another site and never shows its list', async () => {
    const { id } = await setup();
    await seed(id, 1, { author: 'Ana' });
    const { intruder, other } = await createOtherSiteMember();

    expect((await get(PAGE(id), intruder)).status).toBe(404);
    expect((await get(PAGE(id), other.cookie)).status).toBe(404);
  });
});

describe('approving, refusing and deleting', () => {
  it('approves a waiting testimonial and answers back to the list', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1);

    const done = await decide(cookie, id, 'approve', 1);

    expect(where(done)).toBe(`${PAGE(id)}?feito=1`);
    expect(await statusOf(1)).toBe('approved');
  });

  it('lets the team decide as well', async () => {
    const { id, team } = await setup();
    await seed(id, 1);

    expect(where(await decide(team, id, 'refuse', 1))).toBe(`${PAGE(id)}?feito=1`);
    expect(await statusOf(1)).toBe('refused');
  });

  it('never moves a refused testimonial back to approved', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1, { status: 'refused' });

    const answer = await decide(cookie, id, 'approve', 1);

    expect(where(answer)).toContain('erro=testimonial.changed');
    expect(where(answer)).not.toContain('feito=1');
    expect(await statusOf(1)).toBe('refused');
  });

  it('keeps an approved testimonial approved when a stale page refuses it without the warning', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1, { status: 'approved' });

    const stale = await decide(cookie, id, 'refuse', 1);
    const again = await decide(cookie, id, 'approve', 1);

    expect(where(stale)).toContain('erro=testimonial.changed');
    expect(where(again)).toBe(`${PAGE(id)}?feito=1`);
    expect(await statusOf(1)).toBe('approved');
  });

  it('keeps an approved or refused testimonial when a delete comes with only the plain confirmation', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1, { status: 'approved' });
    await seed(id, 2, { status: 'refused' });

    const approved = await decide(cookie, id, 'delete', 1, { confirm: 'yes' });
    const refused = await decide(cookie, id, 'delete', 2, { confirm: 'yes' });

    expect(where(approved)).toContain('erro=testimonial.changed');
    expect(where(refused)).toContain('erro=testimonial.changed');
    expect(await statusOf(1)).toBe('approved');
    expect(await statusOf(2)).toBe('refused');
  });

  it('takes the refusal of an approved testimonial only with the warning that it may still be live', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1, { status: 'approved' });

    const plain = await decide(cookie, id, 'refuse', 1, { confirm: 'yes' });
    const warned = await decide(cookie, id, 'refuse', 1, { live: 'yes' });

    expect(where(plain)).toContain('erro=request.invalid');
    expect(where(warned)).toBe(`${PAGE(id)}?feito=1`);
    expect(await statusOf(1)).toBe('refused');
  });

  it('warns before refusing an approved testimonial that the page may still show', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1, { status: 'approved' });
    await seed(id, 2, { status: 'pending' });

    const html = await (await get(PAGE(id), cookie)).text();
    const refuse = await decide(cookie, id, 'refuse', 1, { live: 'yes' });

    expect(html.match(/name="confirm"/g)).toHaveLength(1);
    expect(html.match(/name="live"/g)).toHaveLength(2);
    expect(html).toContain('I understand that if it is already on the published page');
    expect(where(refuse)).toBe(`${PAGE(id)}?feito=1`);
    expect(await statusOf(1)).toBe('refused');
  });

  it('warns with the live wording before deleting an approved or a refused testimonial', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1, { status: 'refused' });
    await seed(id, 2, { status: 'approved' });

    const html = await (await get(PAGE(id), cookie)).text();
    const gone = await decide(cookie, id, 'delete', 2, { live: 'yes' });

    expect(html.match(/name="live"/g)).toHaveLength(3);
    expect(html.match(/name="confirm"/g)).toBeNull();
    expect(where(gone)).toBe(`${PAGE(id)}?feito=1`);
    expect(await statusOf(2)).toBeUndefined();
    expect(await statusOf(1)).toBe('refused');
  });

  it('deletes only with the confirmation', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1);
    await seed(id, 2);

    const refused = await decide(cookie, id, 'delete', 1, { confirm: 'no' });
    const done = await decide(cookie, id, 'delete', 1, { confirm: 'yes' });

    expect(where(refused)).toContain('erro=request.invalid');
    expect(where(done)).toBe(`${PAGE(id)}?feito=1`);
    expect(await statusOf(1)).toBeUndefined();
    expect(await statusOf(2)).toBe('pending');
  });

  it('answers 404 for a testimonial that is gone and for one of another site, and keeps that one', async () => {
    const { cookie, id } = await setup();
    const { other } = await createOtherSiteMember();
    await seed(other.id, 7);

    expect((await decide(cookie, id, 'approve', 7)).status).toBe(404);
    expect((await decide(cookie, id, 'delete', 7, { confirm: 'yes' })).status).toBe(404);
    expect((await decide(other.cookie, id, 'approve', 7)).status).toBe(404);
    expect(await statusOf(7)).toBe('pending');
  });

  it('refuses an id that is not a version 7 id, an unknown action and extra fields without failing', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1);

    for (const fields of [
      { action: 'approve', testimonialId: V4 },
      { action: 'approve', testimonialId: 'nope' },
      { action: 'publish', testimonialId: messageId(1) },
      { action: 'approve', testimonialId: messageId(1), status: 'approved' },
    ]) {
      const response = await act(cookie, id, fields);

      expect(response.status).toBe(302);
      expect(where(response)).toContain('erro=request.invalid');
    }
    expect(await statusOf(1)).toBe('pending');
  });

  it('goes home when deleting the last one closes the module', async () => {
    const { cookie, id } = await setup(published(false));
    await seed(id, 1);

    const home = where(await decide(cookie, id, 'delete', 1, { confirm: 'yes' }));

    expect(home).toBe(`/admin/${id}?feito=1`);
  });

  it('refuses a stranger and an anonymous visitor', async () => {
    const { id } = await setup();
    await seed(id, 1);
    const { intruder } = await createOtherSiteMember();

    const answers = [
      await decide(intruder, id, 'approve', 1),
      await decide('', id, 'refuse', 1),
      await decide('', id, 'delete', 1, { confirm: 'yes' }),
    ];

    expect(answers.map((answer) => answer.status)).toEqual([404, 302, 302]);
    expect(await statusOf(1)).toBe('pending');
  });

  it('keeps the page cursor when it goes back to the list', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1);
    await seed(id, 2);

    const response = await decide(cookie, id, 'approve', 2, { antes: messageId(9) });

    expect(where(response)).toBe(`${PAGE(id)}?feito=1&antes=${messageId(9)}`);
  });
});

describe('recent sign-in for destructive testimonial actions', () => {
  it('sends an old session back to sign in and keeps the testimonial on delete', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1, { status: 'approved' });
    ageSession();

    const response = await decide(cookie, id, 'delete', 1, { confirm: 'yes', live: 'yes' });

    expect(response.status).toBe(302);
    expect(where(response)).toBe('/entrar?reauth=1');
    expect(await statusOf(1)).toBe('approved');
  });

  it('sends an old session back to sign in when it refuses a live testimonial', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1, { status: 'approved' });
    ageSession();

    const response = await decide(cookie, id, 'refuse', 1, { live: 'yes' });

    expect(where(response)).toBe('/entrar?reauth=1');
    expect(await statusOf(1)).toBe('approved');
  });

  it('still lets an old session approve and refuse a waiting testimonial', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1);
    await seed(id, 2);
    ageSession();

    expect(where(await decide(cookie, id, 'approve', 1))).toBe(`${PAGE(id)}?feito=1`);
    expect(where(await decide(cookie, id, 'refuse', 2))).toBe(`${PAGE(id)}?feito=1`);
    expect(await statusOf(1)).toBe('approved');
    expect(await statusOf(2)).toBe('refused');
  });

  it('answers 404 to a member of another site on a fresh session', async () => {
    const { id } = await setup();
    await seed(id, 1);
    const { intruder } = await createOtherSiteMember();

    expect((await decide(intruder, id, 'delete', 1, { confirm: 'yes' })).status).toBe(404);
    expect(await statusOf(1)).toBe('pending');
  });
});

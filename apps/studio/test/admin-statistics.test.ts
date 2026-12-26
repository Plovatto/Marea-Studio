import { enableSiteWide, disableApp } from '@marea/apps-kit';
import { LIMITS } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { defaultSite } from '../app/sites/default-site.ts';
import { setupPanel } from './panel-kit.ts';
import { createOtherSiteMember, DB, get, withApp } from './setup.ts';
import { publishPage } from './visitor-kit.ts';

withApp();

const DAY = 24 * 60 * 60 * 1000;
const PAGE = (id: string) => `/admin/${id}/estatisticas`;
const day = (ago: number) => new Date(Date.now() - ago * DAY).toISOString().slice(0, 10);

const published = (
  enabled = true,
  patch: (page: Record<string, unknown>) => unknown = (p) => p,
) => {
  const on = enableSiteWide(defaultSite('Loja', 'en'), 'statistics', { label: 'a', message: 'b' });
  return JSON.stringify(
    patch(
      JSON.parse(JSON.stringify(enabled ? on : disableApp(on, 'statistics'))) as Record<
        string,
        unknown
      >,
    ),
  );
};

const seed = (siteId: string, ago: number, kind: string, target: string, count: number) =>
  DB.prepare(
    'insert into site_stats_daily (site_id, day, kind, target, count) values (?, ?, ?, ?, ?)',
  )
    .bind(siteId, day(ago), kind, target, count)
    .run();

const html = async (path: string, cookie: string) => (await get(path, cookie)).text();

describe('statistics module', () => {
  it('shows the menu, the home card and the page to every role', async () => {
    const { cookie, id, team, finance } = await setupPanel(published());
    await seed(id, 0, 'visit', '', 12);
    await seed(id, 1, 'click', 'nav', 4);

    for (const who of [cookie, team, finance]) {
      const home = await html(`/admin/${id}`, who);
      const page = await get(PAGE(id), who);
      const body = await page.text();

      expect(home.match(/id="card-statistics"/g)).toHaveLength(1);
      expect(home).toContain(PAGE(id));
      expect(page.status).toBe(200);
      expect(body).toContain('Last 30 days');
      expect(body).toContain('role="img"');
      expect(body).toContain('Days start at midnight UTC');
    }
  });

  it('adds the visits and the clicks of the period and of the last 7 days on the home card', async () => {
    const { cookie, id } = await setupPanel(published());
    await seed(id, 0, 'visit', '', 12);
    await seed(id, 3, 'visit', '', 8);
    await seed(id, 10, 'visit', '', 100);
    await seed(id, 1, 'click', 'nav', 4);
    await seed(id, 2, 'click', 'hero000001.cta', 6);

    const week = await html(`${PAGE(id)}?dias=7`, cookie);
    const month = await html(`${PAGE(id)}?dias=30`, cookie);
    const home = await html(`/admin/${id}`, cookie);

    expect(week).toMatch(/Visits<\/dt><dd[^>]*>20</);
    expect(week).toMatch(/Button clicks<\/dt><dd[^>]*>10</);
    expect(month).toMatch(/Visits<\/dt><dd[^>]*>120</);
    expect(home).toMatch(/Visits, last 7 days<\/dt><dd[^>]*>20</);
    expect(home).toMatch(/Clicks, last 7 days<\/dt><dd[^>]*>10</);
  });

  it.each([
    ['7', 'dias=7'],
    ['30', 'dias=30'],
    ['90', 'dias=90'],
  ])('marks the period %s days as the current one', async (days, query) => {
    const { cookie, id } = await setupPanel(published());
    await seed(id, 0, 'visit', '', 1);

    const body = await html(`${PAGE(id)}?${query}`, cookie);

    expect(body).toMatch(new RegExp(`aria-current="page"[^>]*>Last ${days} days<`));
    expect(body.match(/aria-current="page"/g)).toHaveLength(2);
  });

  it.each(['15', 'abc', '', '7;', '-1', '%00', '9999999999999999999'])(
    'falls back to 30 days for the period %j and never answers 500',
    async (value) => {
      const { cookie, id } = await setupPanel(published());
      await seed(id, 0, 'visit', '', 1);

      const page = await get(`${PAGE(id)}?dias=${value}`, cookie);

      expect(page.status).toBe(200);
      expect(await page.text()).toMatch(/aria-current="page"[^>]*>Last 30 days</);
    },
  );

  it('lists the buttons with their text from the published page, most clicked first', async () => {
    const { cookie, id } = await setupPanel(published());
    await seed(id, 0, 'click', 'nav', 3);
    await seed(id, 0, 'click', 'hero000001.cta', 9);
    await seed(id, 0, 'click', 'gone000001.cta', 2);

    const body = await html(PAGE(id), cookie);

    expect(body).toContain('Top menu button');
    expect(body).toContain('Button no longer on the page');
    expect(body.indexOf('Clicks: 9')).toBeLessThan(body.indexOf('Clicks: 3'));
    expect(body.indexOf('Clicks: 3')).toBeLessThan(body.indexOf('Clicks: 2'));
  });

  it('shows the text of a button as text and never as markup', async () => {
    const page = published(true, (site) => ({
      ...site,
      nav: { ...(site.nav as object), button: { text: '<script>alert(1)</script>' } },
    }));
    const { cookie, id } = await setupPanel(page);
    await seed(id, 0, 'click', 'nav', 1);

    const body = await html(PAGE(id), cookie);

    expect(body).not.toContain('<script>alert(1)</script>');
    expect(body).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('says there is nothing yet and draws no chart when no event was counted', async () => {
    const { cookie, id } = await setupPanel(published());

    const body = await html(PAGE(id), cookie);

    expect(body).toContain('No visits counted in this period.');
    expect(body).toContain('No clicks on the main buttons in this period.');
    expect(body).not.toContain('role="img"');
  });

  it('says counting is paused when the site spent the limit of today', async () => {
    const { cookie, id } = await setupPanel(published());
    await seed(id, 0, 'visit', '', LIMITS.statisticsPerSitePerDay);

    expect(await html(PAGE(id), cookie)).toContain('Counting stopped for today');
  });

  it('puts the numbers of a day in the day of the UTC clock, with the days of no data at zero', async () => {
    const { cookie, id } = await setupPanel(published());
    await seed(id, 0, 'visit', '', 2);

    const body = await html(PAGE(id), cookie);
    const zeros = body.match(/<td class="p-2 text-right">0<\/td>/g) ?? [];

    expect(zeros).toHaveLength(2 * 29 + 1);
  });

  it('hides the module while the app is off and nothing was counted', async () => {
    const { cookie, id } = await setupPanel(published(false));

    expect((await get(PAGE(id), cookie)).status).toBe(404);
    expect(await html(`/admin/${id}`, cookie)).not.toContain('id="card-statistics"');
  });

  it('keeps the module while numbers exist even with the app off', async () => {
    const { cookie, id } = await setupPanel(published(false));
    await seed(id, 0, 'visit', '', 5);

    const page = await get(PAGE(id), cookie);

    expect(page.status).toBe(200);
    expect(await page.text()).toMatch(/Visits<\/dt><dd[^>]*>5</);
  });

  it('answers 404 without a published copy', async () => {
    const { cookie, id } = await setupPanel(null);

    expect((await get(PAGE(id), cookie)).status).toBe(404);
  });

  it('answers 404 for a published copy without the app', async () => {
    const { cookie, id } = await setupPanel('{"apps":{},"sections":[]}');

    expect((await get(PAGE(id), cookie)).status).toBe(404);
  });

  it('answers 404 to a member of another site and never shows its numbers', async () => {
    const { id } = await setupPanel(published());
    await seed(id, 0, 'visit', '', 77);
    const { intruder, other } = await createOtherSiteMember();

    const answers = await Promise.all(
      [intruder, other.cookie].map(async (who) => (await get(PAGE(id), who)).status),
    );

    expect(answers).toEqual([404, 404]);
  });

  it('shows only the numbers of its own site', async () => {
    const mine = await setupPanel(published());
    await seed(mine.id, 0, 'visit', '', 3);
    const { other } = await createOtherSiteMember();
    await publishPage(other.id, published());
    await seed(other.id, 0, 'visit', '', 500);

    const body = await html(PAGE(mine.id), mine.cookie);

    expect(body).toMatch(/Visits<\/dt><dd[^>]*>3</);
  });

  it('is a read-only page: it has no form and no action', async () => {
    const { cookie, id } = await setupPanel(published());
    await seed(id, 0, 'visit', '', 1);

    expect(await html(PAGE(id), cookie)).not.toContain('<form');
  });
});

import { publishedKey } from '@marea/schema';
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { siteJson } from './plans-site.ts';
import {
  addMember,
  createOtherSiteMember,
  createOwnedSite as owner,
  DB,
  get,
  outside,
  post,
  seedSubscriber,
  signInByCode,
  SUBSCRIBER,
  withApp,
} from './setup.ts';

withApp();

const BUCKET = (env as unknown as { BUCKET: R2Bucket }).BUCKET;
const KEY = `asaas_${'a'.repeat(30)}Z9x2`;
const ON = siteJson();
const OFF = ON.replace('"enabled":true', '"enabled":false');
const NO_APP = JSON.stringify({ apps: {}, sections: [] });
const OTHER_APP = JSON.stringify({
  apps: { whatsapp: { enabled: true, config: {} } },
  sections: [],
});
const MODULE_PAGES = ['/assinantes', '/cobrancas', '/ajustes'];
const EMPTY = 'No module is on';

async function setup(published: string | null) {
  const { cookie, id } = await owner();
  await post(`/editar/${id}/asaas`, { apiKey: KEY, environment: 'sandbox' }, { cookie });
  await get(`/editar/${id}/equipe`, cookie);
  if (published !== null) await BUCKET.put(publishedKey(id), published);
  outside.asaasCalls.length = 0;
  return { cookie, id };
}

const pageStatuses = (cookie: string, siteId: string, pages: readonly string[]) =>
  Promise.all(pages.map(async (page) => (await get(`/admin/${siteId}${page}`, cookie)).status));

const where = (response: Response) => response.headers.get('location') ?? '';

const cancel = (cookie: string, siteId: string) =>
  post(
    `/admin/${siteId}/acao`,
    { back: 'assinantes', action: 'cancel', subscriberId: SUBSCRIBER, confirm: 'yes' },
    { cookie },
  );

const subscribers = () =>
  DB.prepare('select status from subscribers')
    .all<{ status: string }>()
    .then((result) => result.results);

describe('panel modules', () => {
  it('shows the menu and one card for the plans module to the owner, finance and team', async () => {
    const { cookie, id } = await setup(ON);
    const finance = await addMember(id, cookie, 'financeiro', 'fin@example.com');
    const team = await addMember(id, cookie, 'equipe', 'eq@example.com');

    for (const who of [cookie, finance, team]) {
      const response = await get(`/admin/${id}`, who);
      const html = await response.text();

      expect(response.status).toBe(200);
      expect(html.match(/id="card-plans"/g)).toHaveLength(1);
      expect(html).not.toContain(EMPTY);
      for (const page of MODULE_PAGES) expect(html).toContain(`/admin/${id}${page}`);
      expect(await pageStatuses(who, id, MODULE_PAGES)).toEqual([200, 200, 200]);
    }
  });

  it.each([
    ['no published copy', null],
    ['no app', NO_APP],
    ['an app without a module', OTHER_APP],
    ['a broken published copy', '{'],
  ])('shows the empty state and no module for %s', async (_name, published) => {
    const { cookie, id } = await setup(published);
    const team = await addMember(id, cookie, 'equipe', 'eq@example.com');

    for (const who of [cookie, team]) {
      const response = await get(`/admin/${id}`, who);
      const html = await response.text();

      expect(response.status).toBe(200);
      expect(html).toContain(EMPTY);
      expect(html).not.toContain('id="card-plans"');
      for (const page of MODULE_PAGES) expect(html).not.toContain(`/admin/${id}${page}`);
      expect(await pageStatuses(who, id, MODULE_PAGES)).toEqual([404, 404, 404]);
    }
  });

  it('answers a module that is off with a translated page that links back, and keeps the 404', async () => {
    const { cookie, id } = await setup(NO_APP);

    for (const page of MODULE_PAGES) {
      const response = await get(`/admin/${id}${page}`, cookie);
      const html = await response.text();

      expect(response.status).toBe(404);
      expect(html).toContain('Page not found');
      expect(html).toContain('This module is off or you do not have access to it.');
      expect(html).toContain(`href="/admin/${id}"`);
      expect(html).toContain('href="/"');
      expect(html).toContain('<title>Customer panel · Marea Studio</title>');
    }
  });

  it('hides the module of an app that is off when only canceled subscribers are left, and keeps the data', async () => {
    const { cookie, id } = await setup(OFF);
    await seedSubscriber(id, 'canceled');
    const team = await addMember(id, cookie, 'equipe', 'eq@example.com');

    for (const who of [cookie, team]) {
      expect(await (await get(`/admin/${id}`, who)).text()).toContain(EMPTY);
      expect(await pageStatuses(who, id, MODULE_PAGES)).toEqual([404, 404, 404]);
      expect((await cancel(who, id)).status).toBe(404);
    }
    expect(outside.asaasCalls).toEqual([]);
    expect(await subscribers()).toEqual([{ status: 'canceled' }]);

    await BUCKET.put(publishedKey(id), ON);

    expect(await (await get(`/admin/${id}/assinantes`, cookie)).text()).toContain('Caio');
    expect(await (await get(`/admin/${id}`, cookie)).text()).toContain('id="card-plans"');
  });

  it('does not count the subscribers of another site when it decides to keep the module', async () => {
    const { cookie, id } = await setup(OFF);
    const { other } = await createOtherSiteMember();
    await seedSubscriber(other.id);

    expect(await (await get(`/admin/${id}`, cookie)).text()).toContain(EMPTY);
    expect(await pageStatuses(cookie, id, MODULE_PAGES)).toEqual([404, 404, 404]);
  });

  it.each([
    ['the app is off', OFF],
    ['the site is not published', null],
    ['the published copy is broken', '{'],
    ['the published copy has no app', NO_APP],
  ])(
    'keeps the module while a subscriber is live when %s, until the last one is canceled',
    async (_name, published) => {
      const { cookie, id } = await setup(published);
      await seedSubscriber(id);
      const finance = await addMember(id, cookie, 'financeiro', 'fin@example.com');
      const team = await addMember(id, cookie, 'equipe', 'eq@example.com');

      for (const who of [cookie, finance, team]) {
        const html = await (await get(`/admin/${id}`, who)).text();

        expect(html.match(/id="card-plans"/g)).toHaveLength(1);
        expect(html).not.toContain(EMPTY);
        expect(await pageStatuses(who, id, MODULE_PAGES)).toEqual([200, 200, 200]);
      }
      const list = (who: string) => get(`/admin/${id}/assinantes`, who).then((r) => r.text());
      expect(await list(cookie)).toContain(`/admin/${id}/acao`);
      expect(await list(team)).not.toContain('/acao');
      expect(where(await cancel(team, id))).toContain('erro=request.forbidden');

      expect(where(await cancel(cookie, id))).toContain('feito=1');
      expect(outside.asaasCalls).toMatchObject([
        { method: 'DELETE', path: '/v3/subscriptions/sub_1' },
      ]);
      expect(await (await get(`/admin/${id}`, cookie)).text()).toContain(EMPTY);
      expect(await pageStatuses(cookie, id, MODULE_PAGES)).toEqual([404, 404, 404]);
      expect(await subscribers()).toEqual([{ status: 'canceled' }]);
    },
  );

  it('fails cleanly with its own code when a plan change needs a published copy that is missing', async () => {
    const { cookie, id } = await setup(null);
    await seedSubscriber(id);

    const response = await post(
      `/admin/${id}/acao`,
      {
        back: 'assinantes',
        action: 'change_plan',
        subscriberId: SUBSCRIBER,
        choice: 'pro0000001|month',
      },
      { cookie },
    );

    expect(where(response)).toContain('erro=subscribe.unavailable');
    expect(outside.asaasCalls).toEqual([]);
  });

  it.each([
    ['on', ON],
    ['off', OFF],
  ])(
    'answers not found to a stranger and to a member of another site with the app %s',
    async (_name, published) => {
      const { id } = await setup(published);
      await seedSubscriber(id);
      const stranger = await signInByCode('zed@example.com');
      const { intruder } = await createOtherSiteMember();

      for (const who of [stranger, intruder]) {
        expect(await pageStatuses(who, id, ['', ...MODULE_PAGES])).toEqual([404, 404, 404, 404]);
        expect((await cancel(who, id)).status).toBe(404);
      }
      expect(outside.asaasCalls).toEqual([]);
    },
  );
});

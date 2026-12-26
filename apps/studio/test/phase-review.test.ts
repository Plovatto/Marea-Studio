import { publishedKey } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { bindings, HOST, KEY, paid, subscribeAs, webhook } from './plans-kit.ts';
import { siteJson } from './plans-site.ts';
import {
  createOwnedSite as owner,
  DB,
  get,
  outside,
  post,
  signInByCode,
  withApp,
} from './setup.ts';

withApp();

const statuses = () =>
  DB.prepare('select status from subscribers')
    .all<{ status: string }>()
    .then((result) => result.results.map((row) => row.status));

describe('phase 4 review: connect, plans, subscribe, webhook and admin', () => {
  it('carries one subscriber from the editor settings to the admin panel and back to canceled', async () => {
    const { cookie, id } = await owner();
    await post(`/editar/${id}/asaas`, { apiKey: KEY, environment: 'sandbox' }, { cookie });
    await bindings.BUCKET.put(publishedKey(id), siteJson());
    await bindings.SITE_HOSTS.put(`host:${HOST}`, id);

    const created = await subscribeAs('ana@example.test', '203.0.113.9');
    expect(created.status).toBe(201);
    expect(await statuses()).toEqual(['pending']);

    expect((await webhook(id, paid('pay_review'))).status).toBe(200);
    expect((await webhook(id, paid('pay_review'))).status).toBe(200);
    expect(await statuses()).toEqual(['active']);
    expect(
      (await DB.prepare('select count(*) as total from charges').first<{ total: number }>())?.total,
    ).toBe(1);

    const list = await (await get(`/admin/${id}/assinantes`, cookie)).text();
    expect(list).toContain('ana@example.test');

    outside.asaasCalls.length = 0;
    const cancel = await post(
      `/admin/${id}/acao`,
      {
        back: 'assinantes',
        action: 'cancel',
        confirm: 'yes',
        subscriberId:
          (await DB.prepare('select id from subscribers').first<{ id: string }>())?.id ?? '',
      },
      { cookie },
    );
    expect(cancel.headers.get('location')).toContain('feito=1');
    expect(outside.asaasCalls).toMatchObject([
      { method: 'DELETE', path: '/v3/subscriptions/sub_review' },
    ]);
    expect(await statuses()).toEqual(['canceled']);
  });

  it('keeps another tenant out of the panel and out of the subscriber data', async () => {
    const { cookie, id } = await owner('ana@example.com', 'loja');
    await post(`/editar/${id}/asaas`, { apiKey: KEY, environment: 'sandbox' }, { cookie });
    await bindings.BUCKET.put(publishedKey(id), siteJson());
    await bindings.SITE_HOSTS.put(`host:${HOST}`, id);
    await subscribeAs('ana@example.test', '203.0.113.9');

    const stranger = await signInByCode('eve@example.com');
    expect((await get(`/admin/${id}/assinantes`, stranger)).status).toBe(404);
    expect((await get(`/admin/${id}`, stranger)).status).toBe(404);
  });
});

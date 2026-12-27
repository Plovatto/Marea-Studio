import { restoreSite, suspendSite } from '@marea/db';
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { png } from './images.ts';
import { setupPanel } from './panel-kit.ts';
import {
  createOwnedSite as owner,
  DB,
  jsonErrorOf as errorOf,
  postBody as send,
  signInByCode,
  withApp,
} from './setup.ts';

withApp();

const { BUCKET } = env as unknown as { BUCKET: R2Bucket };

const unpublish = (id: string, cookie: string) => send(`/editar/${id}/despublicar`, cookie, '{}');
const upload = (id: string, cookie: string) =>
  send(`/editar/${id}/imagens`, cookie, png(640, 480), undefined, 'image/png');
const assist = (id: string, cookie: string) =>
  send(
    `/editar/${id}/assistente`,
    cookie,
    JSON.stringify({ requestId: 'request-0001', rev: 1, message: 'Change the title' }),
  );
const panelAssist = (id: string, cookie: string) =>
  send(`/admin/${id}/assistente`, cookie, JSON.stringify({ kind: 'accept' }));

const refusedWith = async (response: Response, status: number, code: string) => {
  expect(response.status).toBe(status);
  expect(await errorOf(response)).toBe(code);
};

describe('actions on a suspended site', () => {
  it('refuses to unpublish and leaves the published copy and the live version', async () => {
    const { cookie, id } = await owner();
    expect((await send(`/editar/${id}/publicar`, cookie, '{"rev":1}')).status).toBe(200);
    await suspendSite(DB, id, 1);

    await refusedWith(await unpublish(id, cookie), 403, 'site.suspended');

    expect(await BUCKET.head(`sites/${id}/published.json`)).not.toBeNull();
    const live = await DB.prepare(
      "select count(*) as total from site_versions where state = 'live'",
    ).first<number>('total');
    expect(live).toBe(1);
  });

  it('refuses an image upload and stores nothing', async () => {
    const { cookie, id } = await owner();
    await suspendSite(DB, id, 1);

    await refusedWith(await upload(id, cookie), 403, 'site.suspended');

    expect((await BUCKET.list({ prefix: `sites/${id}/img/` })).objects).toEqual([]);
  });

  it('refuses the editor assistant before spending credits', async () => {
    const { cookie, id } = await owner();
    await suspendSite(DB, id, 1);

    await refusedWith(await assist(id, cookie), 403, 'site.suspended');

    expect(
      (await DB.prepare('select count(*) as total from ai_ledger').first<number>('total')) ?? 0,
    ).toBe(0);
  });

  it('refuses the panel assistant', async () => {
    const { cookie, id } = await setupPanel(null);
    await suspendSite(DB, id, 1);

    await refusedWith(await panelAssist(id, cookie), 403, 'site.suspended');
  });

  it('answers not found, not suspended, to another account on every action', async () => {
    const { id } = await owner();
    await suspendSite(DB, id, 1);
    const other = await signInByCode('bia@example.com');

    for (const response of [
      await unpublish(id, other),
      await upload(id, other),
      await assist(id, other),
    ]) {
      await refusedWith(response, 404, 'site.not_found');
    }
  });

  it('refuses a publish that would only restore the stored copy, and works again after a restore', async () => {
    const { cookie, id } = await owner();
    expect((await send(`/editar/${id}/publicar`, cookie, '{"rev":1}')).status).toBe(200);
    await BUCKET.delete(`sites/${id}/published.json`);
    await suspendSite(DB, id, 1);

    await refusedWith(
      await send(`/editar/${id}/publicar`, cookie, '{"rev":1}'),
      403,
      'site.suspended',
    );
    expect(await BUCKET.head(`sites/${id}/published.json`)).toBeNull();

    await restoreSite(DB, id);
    expect((await send(`/editar/${id}/publicar`, cookie, '{"rev":1}')).status).toBe(200);
    expect(await BUCKET.head(`sites/${id}/published.json`)).not.toBeNull();
  });
});

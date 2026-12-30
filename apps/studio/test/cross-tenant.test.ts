import { beforeEach, describe, expect, it } from 'vitest';
import routeTable from '../app/routes.ts?raw';
import { allAppsSite, PRIVATE, saveAndPublish, visitorsOf } from './all-apps.ts';
import { at } from './cron-kit.ts';
import { png } from './images.ts';
import {
  addMember,
  createOwnedSite,
  DB,
  get,
  post,
  postBody,
  seedSubscriber,
  SUBSCRIBER,
  withApp,
} from './setup.ts';

withApp();

const NOW = Date.UTC(2026, 5, 10, 15);
const ASAAS_KEY = `asaas_${'a'.repeat(30)}Z9x2`;
const REQUEST_ID = 'tenant-request-0001';
const FILE = `${'a'.repeat(64)}.png`;

const NOT_OF_AN_OWNER = ['api/planos/asaas/:siteId', 'verificar/:siteId'];

const NOT_KEPT_BY_AN_APP = ['ai_page_runs', 'deleted_slugs'];

const ROUTE = /route\(\s*'([^']+)',\s*'(routes\/[^']+)'/gu;

interface RouteModule {
  loader?: unknown;
  action?: unknown;
}

const modules = import.meta.glob<RouteModule>('../app/routes/*');

const siteRoutes = [...routeTable.matchAll(ROUTE)]
  .map(([, path = '', file = '']) => ({ path, file }))
  .filter(({ path }) => path.includes(':siteId') && !NOT_OF_AN_OWNER.includes(path));

type Send = (path: string, cookie: string) => Promise<Response>;

const form =
  (fields: Record<string, string>): Send =>
  (path, cookie) =>
    post(path, fields, { cookie });

const json =
  (body: object): Send =>
  (path, cookie) =>
    postBody(path, cookie, JSON.stringify(body));

const ACTIONS: Record<string, Send> = {
  'admin/:siteId/acao': form({
    back: 'assinantes',
    action: 'cancel',
    confirm: 'yes',
    subscriberId: SUBSCRIBER,
  }),
  'admin/:siteId/assistente': json({ kind: 'accept' }),
  'admin/:siteId/mensagens/acao': form({ action: 'mark', status: 'read' }),
  'admin/:siteId/lista/acao': form({ action: 'delete', confirm: 'yes' }),
  'admin/:siteId/depoimentos/acao': form({ action: 'approve' }),
  'admin/:siteId/agenda/acao': form({ action: 'approve' }),
  'admin/:siteId/privacidade': form({ email: 'person@example.test' }),
  'admin/:siteId/privacidade/baixar': form({ email: 'person@example.test' }),
  'admin/:siteId/privacidade/apagar': form({ email: 'person@example.test', confirm: 'yes' }),
  'renomear/:siteId': json({ name: 'Taken' }),
  'editar/:siteId/rascunho': json({ rev: 2, site: allAppsSite() }),
  'editar/:siteId/assistente': json({ requestId: REQUEST_ID, rev: 2, message: 'Change the title' }),
  'editar/:siteId/publicar': json({ rev: 2 }),
  'editar/:siteId/despublicar': json({}),
  'editar/:siteId/apagar': json({ confirm: 'loja' }),
  'editar/:siteId/imagens': (path, cookie) =>
    postBody(path, cookie, png(10, 10), undefined, 'image/png'),
  'editar/:siteId/endereco': json({ slug: 'taken-address' }),
  'editar/:siteId/asaas': form({ apiKey: ASAAS_KEY, environment: 'sandbox' }),
  'editar/:siteId/equipe': form({ email: 'eve@example.com', role: 'equipe' }),
  'editar/:siteId/dominios': form({ intent: 'connect', hostname: 'www.taken.com.br' }),
  'editar/:siteId/comecar/criar': json({
    requestId: REQUEST_ID,
    description: 'A bakery with bread made every morning',
  }),
};

const addressFor = (path: string, siteId: string) =>
  `/${path.replace(':siteId', siteId).replace(':file', FILE)}`;

const siteTables = async () =>
  (
    await DB.prepare(
      "select name from sqlite_master where type = 'table' and sql like '%`site_id`%' order by name",
    ).all<{ name: string }>()
  ).results
    .map(({ name }) => name)
    .filter((name) => !NOT_KEPT_BY_AN_APP.includes(name));

async function rowsOf(siteId: string) {
  const tables = await siteTables();
  const found = await DB.batch(
    tables.map((table) =>
      DB.prepare(`select * from ${table} where site_id = ? order by 1, 2, 3`).bind(siteId),
    ),
  );
  return Object.fromEntries(tables.map((table, index) => [table, found[index]?.results ?? []]));
}

const idIn = async (table: string, siteId: string) =>
  (
    await DB.prepare(`select id from ${table} where site_id = ?`)
      .bind(siteId)
      .first<{ id: string }>()
  )?.id ?? '';

async function filledSite(email: string, slug: string) {
  const owner = await createOwnedSite(email, slug);
  await get(`/editar/${owner.id}/equipe`, owner.cookie);
  await saveAndPublish(owner.id, owner.cookie, allAppsSite(), 1);
  const visitors = await visitorsOf(owner.id, slug, NOW);
  for (const answer of [
    await visitors.contact(),
    await visitors.newsletter(),
    await visitors.testimonial(),
    await visitors.book(),
    await visitors.open(),
  ]) {
    expect(answer.ok).toBe(true);
  }
  return owner;
}

async function twoTenants() {
  const mine = await filledSite('ana@example.com', 'loja');
  await post(
    `/editar/${mine.id}/asaas`,
    { apiKey: ASAAS_KEY, environment: 'sandbox' },
    { cookie: mine.cookie },
  );
  await seedSubscriber(mine.id, 'past_due');
  await DB.batch([
    DB.prepare(
      `insert into charges (site_id, asaas_payment_id, subscriber_id, status, amount_minor, due_date,
        event_at, created_at, updated_at)
       values (?, 'pay_1', ?, 'overdue', 4990, '2026-06-01', 1, 1, 1)`,
    ).bind(mine.id, SUBSCRIBER),
    DB.prepare(
      "insert into site_notices (site_id, day, sent_at, created_at) values (?, '2026-06-10', 1, 1)",
    ).bind(mine.id),
    DB.prepare(
      "insert into domains (id, site_id, hostname, state, challenge, created_at, updated_at) values ('domain-1', ?, 'www.mine.com.br', 'pending', 'marea-00000000000000000000000000000000', 1, 1)",
    ).bind(mine.id),
  ]);
  const theirs = await filledSite('bob@example.com', 'outra');
  const member = await addMember(theirs.id, theirs.cookie, 'equipe', 'carl@example.com');
  return { mine, theirs, member };
}

beforeEach(() => {
  at(NOW);
});

describe('a site of another owner', () => {
  it('has a request for every action route that names a site', async () => {
    const withAction: string[] = [];
    for (const { path, file } of siteRoutes) {
      if ((await modules[`../app/${file}`]?.())?.action) withAction.push(path);
    }
    const sorted = (paths: string[]) => paths.toSorted((a, b) => a.localeCompare(b));

    expect(siteRoutes.length).toBeGreaterThan(25);
    expect(sorted(Object.keys(ACTIONS))).toEqual(sorted(withAction));
  });

  it('is not found on any route, shows nothing and keeps every row of every table', async () => {
    const { mine, theirs, member } = await twoTenants();
    const before = await rowsOf(mine.id);
    expect(Object.entries(before).filter(([, rows]) => rows.length === 0)).toEqual([]);

    for (const cookie of [theirs.cookie, member]) {
      for (const { path, file } of siteRoutes) {
        const { loader, action } = (await modules[`../app/${file}`]?.()) ?? {};
        const url = addressFor(path, mine.id);
        const answers = [
          ...(loader ? [await get(url, cookie)] : []),
          ...(action ? [await ACTIONS[path]?.(url, cookie)] : []),
        ];
        expect(answers.length, path).toBeGreaterThan(0);
        for (const answer of answers) {
          expect(answer?.status, path).toBe(404);
          expect(await answer?.text(), path).not.toContain(PRIVATE);
        }
      }
    }

    expect(await rowsOf(mine.id)).toEqual(before);
  });

  it('is not reached through the ids of its rows on a site the person does own', async () => {
    const { mine, theirs, member } = await twoTenants();
    const before = await rowsOf(mine.id);
    const [message, contact, testimonial, booking] = await Promise.all(
      ['form_messages', 'mailing_contacts', 'testimonial_submissions', 'bookings'].map((table) =>
        idIn(table, mine.id),
      ),
    );
    const attempts: [string, Record<string, string | undefined>][] = [
      ['mensagens/acao', { action: 'mark', messageId: message, status: 'handled' }],
      ['mensagens/acao', { action: 'delete', messageId: message, confirm: 'yes' }],
      ['lista/acao', { action: 'delete', contactId: contact, confirm: 'yes' }],
      ['depoimentos/acao', { action: 'approve', testimonialId: testimonial }],
      ['depoimentos/acao', { action: 'refuse', testimonialId: testimonial }],
      ['depoimentos/acao', { action: 'delete', testimonialId: testimonial, confirm: 'yes' }],
      ['agenda/acao', { action: 'approve', bookingId: booking }],
      ['agenda/acao', { action: 'decline', bookingId: booking }],
      ['agenda/acao', { action: 'cancel', bookingId: booking, confirm: 'yes' }],
    ];

    for (const cookie of [theirs.cookie, member]) {
      for (const [path, fields] of attempts) {
        const response = await post(
          `/admin/${theirs.id}/${path}`,
          fields as Record<string, string>,
          {
            cookie,
          },
        );
        expect(response.status, `${path} ${String(fields.action)}`).toBe(404);
      }
    }

    expect(await rowsOf(mine.id)).toEqual(before);
  });
});

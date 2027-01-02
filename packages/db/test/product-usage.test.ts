import { PRODUCT_FORMS_KEY } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  consumeCredits,
  consumeDailyLimit,
  readProductUsage,
  reserveEmail,
  type Context,
} from '../src/index.ts';
import { seed } from './domain-kit.ts';
import { ana, bia, create, DAY, DB, START, useDatabase } from './setup.ts';

useDatabase();

const TODAY = '2026-01-01';
const YESTERDAY = '2025-12-31';

const NOW = START + 1000;

const spendCredits = (context: Context, day: string, credits: number, requestId: string) =>
  consumeCredits(context, { day, requestId, action: 'adjust', credits, fallbackQuota: 100 });

const spendForm = (now: number) =>
  consumeDailyLimit(DB, { key: PRODUCT_FORMS_KEY, max: 1000, now });

describe('F5-10 product usage', () => {
  it('F5-10 reads zeros on an empty product', async () => {
    expect(await readProductUsage(DB, NOW, TODAY)).toEqual({
      day: TODAY,
      emails: 0,
      forms: 0,
      aiUsers: 0,
      aiCredits: 0,
      domains: 0,
      kvWrites: 0,
      sites: 0,
      users: 2,
    });
  });

  it('F5-10 counts emails and site notices of the UTC day together', async () => {
    await reserveEmail(DB, { kind: 'login_code', max: 100, now: NOW });
    await reserveEmail(DB, { kind: 'invitation', max: 100, now: NOW });
    const site = await create(ana(), 'loja');
    await DB.prepare(
      'insert into site_notices (site_id, day, sent_at, created_at) values (?, ?, ?, ?)',
    )
      .bind(site.id, TODAY, NOW, NOW)
      .run();

    expect((await readProductUsage(DB, NOW, TODAY)).emails).toBe(3);
  });

  it('F5-10 does not count yesterday emails today', async () => {
    await reserveEmail(DB, { kind: 'login_code', max: 100, now: NOW - DAY });

    expect((await readProductUsage(DB, NOW, TODAY)).emails).toBe(0);
    expect((await readProductUsage(DB, NOW - DAY, TODAY)).emails).toBe(1);
  });

  it('F5-10 counts the product form counter of the day only', async () => {
    await spendForm(NOW);
    await spendForm(NOW);
    await spendForm(NOW - DAY);

    expect((await readProductUsage(DB, NOW, TODAY)).forms).toBe(2);
    expect((await readProductUsage(DB, NOW + DAY, TODAY)).forms).toBe(0);
  });

  it('F5-10 ignores an expired product form counter', async () => {
    await DB.prepare('insert into auth_limits (key, count, expires_at) values (?, ?, ?)')
      .bind(`${PRODUCT_FORMS_KEY}:${TODAY}`, 7, NOW - 1)
      .run();

    expect((await readProductUsage(DB, NOW, TODAY)).forms).toBe(0);
  });

  it('F5-10 sums AI people and credits of the day without yesterday', async () => {
    await spendCredits(ana(), TODAY, 3, 'request-001');
    await spendCredits(ana(), TODAY, 2, 'request-002');
    await spendCredits(bia(), TODAY, 4, 'request-003');
    await spendCredits(bia(), YESTERDAY, 9, 'request-004');

    expect(await readProductUsage(DB, NOW, TODAY)).toMatchObject({ aiUsers: 2, aiCredits: 9 });
  });

  it('F5-10 reads the AI day it is given, apart from the UTC day', async () => {
    await spendCredits(ana(), YESTERDAY, 5, 'request-005');

    expect(await readProductUsage(DB, NOW, YESTERDAY)).toMatchObject({ aiCredits: 5 });
    expect(await readProductUsage(DB, NOW, TODAY)).toMatchObject({ aiCredits: 0 });
  });

  it('F5-10 counts only proved domains', async () => {
    const site = await create(ana(), 'loja');
    await seed(site.id, 'active', 'a.example.com', true);
    await seed(site.id, 'pending', 'b.example.com', false);

    expect((await readProductUsage(DB, NOW, TODAY)).domains).toBe(1);
  });

  it('F5-10 counts the KV writes of the day and never consumes any', async () => {
    await create(ana(), 'loja');
    const before = await readProductUsage(DB, NOW, TODAY);
    const again = await readProductUsage(DB, NOW, TODAY);

    expect(before.kvWrites).toBe(1);
    expect(again.kvWrites).toBe(1);
    expect((await readProductUsage(DB, NOW + DAY, TODAY)).kvWrites).toBe(0);
  });

  it('F5-10 counts sites and users', async () => {
    await create(ana(), 'loja');
    await create(bia(), 'cafe');

    expect(await readProductUsage(DB, NOW, TODAY)).toMatchObject({ sites: 2, users: 2 });
  });
});

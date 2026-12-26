import { nameKeyWords } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { findPanelPeople, listPersonNames, openSiteScope } from '../src/index.ts';
import {
  ana,
  bia,
  clock,
  countingDatabase,
  create,
  DB,
  planDetails,
  rowId,
  useDatabase,
} from './setup.ts';

useDatabase();

const scope = () => openSiteScope({ d1: DB, now: () => clock.now });

const seed = (siteId: string, index: number, name: string, subscription: string | null = 'sub') =>
  DB.prepare(
    `insert into subscribers (id, site_id, plan_id, cycle, amount_minor, currency, name, email,
       status, status_at, asaas_customer_id, asaas_subscription_id, created_at, updated_at)
     values (?, ?, 'basic00001', 'month', 4990, 'BRL', ?, ?, 'active', 0, 'cus_1', ?, 1, 1)`,
  )
    .bind(
      rowId(index),
      siteId,
      name,
      `s${String(index)}@example.test`,
      subscription === null ? null : `${subscription}_${String(index)}`,
    )
    .run();

describe('panel people search', () => {
  it('matches the start of the name or of any word of it, in the site only', async () => {
    const { id } = await create(ana(), 'ana-site');
    const other = await create(bia(), 'bia-site');
    await seed(id, 1, 'Ana Souza');
    await seed(id, 2, 'Maria Ana Lima');
    await seed(id, 3, 'Mariana Costa');
    await seed(other.id, 4, 'Ana Rocha');

    const rows = await findPanelPeople(scope(), id, ['ana'], 10);

    expect(rows.map(({ nameKey }) => nameKey)).toEqual(['ana souza', 'maria ana lima']);
    expect(await findPanelPeople(scope(), other.id, ['ana'], 10)).toEqual([
      { id: rowId(4), nameKey: 'ana rocha' },
    ]);
  });

  it('needs every word to match, and leaves out people without a linked subscription', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, 1, 'Ana Souza');
    await seed(id, 2, 'Ana Lima');
    await seed(id, 3, 'Ana Souza Pinto', null);

    const rows = await findPanelPeople(scope(), id, ['ana', 'sou'], 10);

    expect(rows).toEqual([{ id: rowId(1), nameKey: 'ana souza' }]);
  });

  it('finds the person among more than 1,000 subscribers and stops at the limit', async () => {
    const { id } = await create(ana(), 'ana-site');
    await DB.prepare(
      `with recursive n(i) as (select 1 union all select i + 1 from n where i < 1200)
       insert into subscribers (id, site_id, plan_id, cycle, amount_minor, currency, name, email,
         status, status_at, asaas_customer_id, asaas_subscription_id, created_at, updated_at)
       select printf('01890000-0000-7000-8000-%012d', i + 100), ?, 'basic00001', 'month', 4990, 'BRL',
         'Person ' || i, 'p' || i || '@example.com', 'active', 0, 'cus_1', 'sub_p' || i, 9, 9 from n`,
    )
      .bind(id)
      .run();
    await seed(id, 1, 'Zed Oldest');

    expect(await findPanelPeople(scope(), id, ['zed'], 10)).toEqual([
      { id: rowId(1), nameKey: 'zed oldest' },
    ]);
    expect(await findPanelPeople(scope(), id, ['person'], 7)).toHaveLength(7);
  });

  it('treats the typed characters as text, never as pattern or SQL', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, 1, 'Ana Souza');
    await seed(id, 2, 'A*a Star');

    const literal = await findPanelPeople(scope(), id, ['a*'], 10);
    const wildcards = await Promise.all(
      ['*', '%', '_', '?', '[a-z]', "x' or 1=1 --"].map((word) =>
        findPanelPeople(scope(), id, [word], 10),
      ),
    );

    expect(literal).toEqual([{ id: rowId(2), nameKey: 'a*a star' }]);
    expect(wildcards).toEqual([[], [], [], [], [], []]);
    expect(await DB.prepare('select count(*) as total from subscribers').first()).toEqual({
      total: 2,
    });
  });

  it('ignores case and accents of the stored name and of the typed word', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, 1, 'JOSÉ Álvaro');
    await seed(id, 2, 'Zoë  Müller');
    await seed(id, 3, 'Łukasz Çelik');

    const found = (words: string[]) =>
      findPanelPeople(scope(), id, words, 10).then((rows) => rows.map(({ id: found }) => found));

    expect(await found(['jose'])).toEqual([rowId(1)]);
    expect(await found(['alvaro', 'jos'])).toEqual([rowId(1)]);
    expect(await found(['muller'])).toEqual([rowId(2)]);
    expect(await found(['zoe', 'mul'])).toEqual([rowId(2)]);
    expect(await found(['celik'])).toEqual([rowId(3)]);
    expect(await found(['łukasz'])).toEqual([rowId(3)]);
    expect(await found(['ukasz'])).toEqual([]);
  });

  it('finds names of every script when typed the way they are stored', async () => {
    const { id } = await create(ana(), 'ana-site');
    const names = [
      'Иван Петров',
      'Γιώργος Νίκου',
      '김민수',
      'がくと',
      'Nguyễn Văn An',
      'Șerban Ionescu',
      'João Silva',
    ];
    for (const [index, name] of names.entries()) await seed(id, index + 1, name);

    const found = async (typed: string) =>
      (await findPanelPeople(scope(), id, nameKeyWords(typed), 10)).map((row) => row.id);

    expect(await found('Иван')).toEqual([rowId(1)]);
    expect(await found('Петров Иван')).toEqual([rowId(1)]);
    expect(await found('Γιώργος')).toEqual([rowId(2)]);
    expect(await found('김민수')).toEqual([rowId(3)]);
    expect(await found('がくと')).toEqual([rowId(4)]);
    expect(await found('nguyễn văn')).toEqual([rowId(5)]);
    expect(await found('Șerban')).toEqual([rowId(6)]);
    expect(await found('joao')).toEqual([rowId(7)]);
    expect(await found('JOÃO sil')).toEqual([rowId(7)]);
  });

  it.each([
    ['no word', []],
    ['an empty word', ['']],
    ['too many words', Array.from({ length: 11 }, () => 'a')],
    ['a word that is too long', ['a'.repeat(101)]],
  ])('rejects %s', async (_name, words) => {
    const { id } = await create(ana(), 'ana-site');

    await expect(findPanelPeople(scope(), id, words, 5)).rejects.toThrow();
  });

  it.each([0, 101, 1.5])('rejects the limit %s', async (limit) => {
    const { id } = await create(ana(), 'ana-site');

    await expect(findPanelPeople(scope(), id, ['a'], limit)).rejects.toThrow();
  });

  it('reads through the name index of the site, never scanning the table', async () => {
    const { id } = await create(ana(), 'ana-site');
    const queries: string[] = [];

    await findPanelPeople(
      openSiteScope({ d1: countingDatabase(queries), now: () => clock.now }),
      id,
      ['a'],
      5,
    );
    const details = await planDetails(queries[0] ?? '', (marks) =>
      Array.from({ length: marks }, (_, index) => (index === 0 ? id : ' a')),
    );

    expect(details).toMatch(/SEARCH subscribers USING INDEX subscribers_site_name_key_idx/);
    expect(details).not.toMatch(/SCAN subscribers/);
  });

  it('lists the newest linked names of the site only, with a bounded limit', async () => {
    const { id } = await create(ana(), 'ana-site');
    const other = await create(bia(), 'bia-site');
    await seed(id, 1, 'Ana Souza');
    await seed(id, 2, 'Bia Lima');
    await seed(id, 3, 'Caio Unlinked', null);
    await seed(other.id, 4, 'Dani Other');
    await DB.prepare('update subscribers set created_at = 10 where id = ?').bind(rowId(2)).run();

    expect(await listPersonNames(scope(), id, 10)).toEqual([
      { id: rowId(2), name: 'Bia Lima' },
      { id: rowId(1), name: 'Ana Souza' },
    ]);
    expect(await listPersonNames(scope(), id, 1)).toHaveLength(1);
    await expect(listPersonNames(scope(), id, 1001)).rejects.toThrow();
    await expect(listPersonNames(scope(), id, 0)).rejects.toThrow();
  });
});

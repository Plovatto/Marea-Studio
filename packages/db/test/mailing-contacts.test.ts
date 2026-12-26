import { LIMITS } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  countMailingContacts,
  DbError,
  deleteMailingContact,
  hasMailingContacts,
  listAllMailingContacts,
  listMailingContacts,
  openSiteScope,
  storeMailingContact,
} from '../src/index.ts';
import {
  ana,
  bia,
  clock,
  countingDatabase,
  create,
  DB,
  request,
  rowId,
  scope,
  seedRows,
  START,
  useDatabase,
} from './setup.ts';

useDatabase();

const VERSION = '0123456789abcdef';

const signUp = (email: string, index: number, patch: object = {}) => ({
  requestId: request(index),
  email,
  consentText: 'I agree.',
  consentVersion: VERSION,
  ...patch,
});

const total = async () =>
  (await DB.prepare('select count(*) as total from mailing_contacts').first<{ total: number }>())
    ?.total;

const totalOf = async (siteId: string) =>
  (
    await DB.prepare('select count(*) as total from mailing_contacts where site_id = ?')
      .bind(siteId)
      .first<{ total: number }>()
  )?.total;

const seed = (siteId: string, count: number, from = 0) =>
  seedRows(count, from, (index) =>
    DB.prepare(
      `insert into mailing_contacts (id, site_id, request_id, email, consent_text, consent_version, consented_at)
       values (?, ?, ?, ?, 'text', ?, 0)`,
    ).bind(rowId(index), siteId, request(index), `seed${String(index)}@example.test`, VERSION),
  );

describe('storing a contact', () => {
  it('keeps the e-mail, the consent text and its version and the moment', async () => {
    const { id } = await create(ana(), 'ana-site');

    expect(await storeMailingContact(scope(), id, signUp('Ana@Example.Test ', 1))).toBe('stored');

    expect(await DB.prepare('select * from mailing_contacts').first()).toMatchObject({
      site_id: id,
      request_id: request(1),
      email: 'ana@example.test',
      consent_text: 'I agree.',
      consent_version: VERSION,
      consented_at: START,
    });
  });

  it('answers repeated for the same e-mail in any case, without a second row', async () => {
    const { id } = await create(ana(), 'ana-site');
    await storeMailingContact(scope(), id, signUp('ana@example.test', 1));

    const again = await storeMailingContact(scope(), id, signUp('ANA@example.test', 2));

    expect(again).toBe('repeated');
    expect(await total()).toBe(1);
  });

  it('answers repeated for the same request id and keeps the first row', async () => {
    const { id } = await create(ana(), 'ana-site');
    await storeMailingContact(scope(), id, signUp('ana@example.test', 1));

    const again = await storeMailingContact(scope(), id, signUp('other@example.test', 1));

    expect(again).toBe('repeated');
    expect(await DB.prepare('select email from mailing_contacts').all()).toMatchObject({
      results: [{ email: 'ana@example.test' }],
    });
  });

  it('counts the same e-mail and request id of two sites apart', async () => {
    const first = await create(ana(), 'ana-site');
    const second = await create(bia(), 'bia-site');

    expect(await storeMailingContact(scope(), first.id, signUp('x@example.test', 1))).toBe(
      'stored',
    );
    expect(await storeMailingContact(scope(), second.id, signUp('x@example.test', 1))).toBe(
      'stored',
    );
    expect(await total()).toBe(2);
  });

  it('takes a person again after the person was removed', async () => {
    const { id } = await create(ana(), 'ana-site');
    await storeMailingContact(scope(), id, signUp('ana@example.test', 1));
    const [row] = (await listMailingContacts(scope(), id, { size: 5 })).contacts;
    await deleteMailingContact(scope(), id, row?.id ?? '');

    expect(await storeMailingContact(scope(), id, signUp('ana@example.test', 2))).toBe('stored');
  });

  it('stops at 2,000 contacts and answers full to a listed and an unlisted e-mail alike', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, LIMITS.newsletterContacts - 1);

    const last = await storeMailingContact(scope(), id, signUp('last@example.test', 9000));
    const over = await storeMailingContact(scope(), id, signUp('over@example.test', 9001));
    const known = await storeMailingContact(scope(), id, signUp('seed5@example.test', 9002));
    const retried = await storeMailingContact(scope(), id, signUp('last@example.test', 9000));

    expect([last, over, known, retried]).toEqual(['stored', 'full', 'full', 'repeated']);
    expect(await total()).toBe(LIMITS.newsletterContacts);
  });

  it('looks the e-mail, the request id and the count up through indexes of the site', async () => {
    const { id } = await create(ana(), 'ana-site');
    const queries: string[] = [];
    const counted = openSiteScope({ d1: countingDatabase(queries), now: () => clock.now });

    await storeMailingContact(counted, id, signUp('plan@example.test', 1));

    expect(queries).toHaveLength(2);
    for (const query of queries) {
      const marks = query.split('?').length - 1;
      const plan = await DB.prepare(`explain query plan ${query}`)
        .bind(...Array.from({ length: marks }, () => id))
        .all<{ detail: string }>();
      const details = plan.results.map((row) => row.detail).join(' ');
      expect(details).not.toMatch(/SCAN mailing_contacts/);
    }
  });

  it('does not count the contacts of another site', async () => {
    const first = await create(ana(), 'ana-site');
    const second = await create(bia(), 'bia-site');
    await seed(second.id, LIMITS.newsletterContacts);

    expect(await storeMailingContact(scope(), first.id, signUp('a@example.test', 1))).toBe(
      'stored',
    );
  });

  it.each([
    ['an e-mail that is not valid', { email: 'ana@' }],
    ['an e-mail with spaces inside', { email: 'a na@example.test' }],
    ['an empty consent text', { consentText: '' }],
    ['a consent text above 300 characters', { consentText: 'a'.repeat(301) }],
    ['a version of the wrong size', { consentVersion: 'abc' }],
    ['a request id that is too short', { requestId: 'short' }],
    ['an unknown field', { extra: 1 }],
  ])('refuses %s', async (_label, patch) => {
    const { id } = await create(ana(), 'ana-site');

    await expect(
      storeMailingContact(scope(), id, signUp('ana@example.test', 1, patch)),
    ).rejects.toThrow();
    expect(await total()).toBe(0);
  });

  it('takes a consent text of exactly 300 characters', async () => {
    const { id } = await create(ana(), 'ana-site');

    const outcome = await storeMailingContact(
      scope(),
      id,
      signUp('ana@example.test', 1, { consentText: 'ç'.repeat(300) }),
    );

    expect(outcome).toBe('stored');
  });

  it('keeps accents and emoji of the consent text as they are', async () => {
    const { id } = await create(ana(), 'ana-site');
    const text = 'Concordo 😀 — ação';

    await storeMailingContact(scope(), id, signUp('ana@example.test', 1, { consentText: text }));

    expect(await DB.prepare('select consent_text from mailing_contacts').first()).toEqual({
      consent_text: text,
    });
  });

  it('answers NOT_FOUND for a site that does not exist', async () => {
    await expect(
      storeMailingContact(scope(), '01890000-0000-7000-8000-00000000ffff', signUp('a@b.test', 1)),
    ).rejects.toEqual(new DbError('NOT_FOUND'));
  });

  it('refuses an id that is not a version 7 id', async () => {
    await expect(
      storeMailingContact(scope(), 'not-an-id', signUp('ana@example.test', 1)),
    ).rejects.toThrow();
  });

  it('is refused by the table itself for an e-mail that is not in lower case', async () => {
    const { id } = await create(ana(), 'ana-site');

    await expect(
      DB.prepare(
        `insert into mailing_contacts (id, site_id, request_id, email, consent_text, consent_version, consented_at)
         values ('01890000-0000-7000-8000-000000000001', ?, ?, 'ANA@example.test', 't', ?, 0)`,
      )
        .bind(id, request(1), VERSION)
        .run(),
    ).rejects.toThrow();
  });

  it('goes away with the site', async () => {
    const { id } = await create(ana(), 'ana-site');
    await storeMailingContact(scope(), id, signUp('ana@example.test', 1));

    await DB.prepare('delete from sites where id = ?').bind(id).run();

    expect(await total()).toBe(0);
  });

  it('writes with one batch of two statements', async () => {
    const { id } = await create(ana(), 'ana-site');
    const queries: string[] = [];

    await storeMailingContact(
      openSiteScope({ d1: countingDatabase(queries), now: () => clock.now }),
      id,
      signUp('ana@example.test', 1),
    );

    expect(queries).toHaveLength(2);
  });
});

describe('reading the list', () => {
  it('pages newest first with a cursor and counts the site', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, 7);

    const first = await listMailingContacts(scope(), id, { size: 5 });
    const second = await listMailingContacts(scope(), id, {
      size: 5,
      ...(first.next ? { before: first.next } : {}),
    });

    expect(first.contacts.map((row) => row.email)).toEqual(
      [6, 5, 4, 3, 2].map((n) => `seed${String(n)}@example.test`),
    );
    expect(second.contacts.map((row) => row.email)).toEqual([
      'seed1@example.test',
      'seed0@example.test',
    ]);
    expect(second.next).toBeNull();
    expect(await countMailingContacts(scope(), id)).toBe(7);
  });

  it('stops counting at the cap and never counts another site', async () => {
    const first = await create(ana(), 'ana-site');
    const second = await create(bia(), 'bia-site');
    await seed(first.id, 130);
    await seed(second.id, 150);

    expect(await countMailingContacts(scope(), first.id, 100)).toBe(101);
    expect(await countMailingContacts(scope(), second.id, 150)).toBe(150);
    expect(await countMailingContacts(scope(), first.id, 130)).toBe(130);
    expect(await countMailingContacts(scope(), first.id)).toBe(130);
    await expect(countMailingContacts(scope(), first.id, -1)).rejects.toThrow();
  });

  it('never lists, counts or exports the contacts of another site', async () => {
    const first = await create(ana(), 'ana-site');
    const second = await create(bia(), 'bia-site');
    await seed(second.id, 3);

    expect((await listMailingContacts(scope(), first.id, { size: 5 })).contacts).toEqual([]);
    expect(await countMailingContacts(scope(), first.id)).toBe(0);
    expect(await listAllMailingContacts(scope(), first.id)).toEqual([]);
    expect(await hasMailingContacts(scope(), first.id)).toBe(false);
    expect(await hasMailingContacts(scope(), second.id)).toBe(true);
  });

  it('exports every contact in order with the consent that was given', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, 3);

    const rows = await listAllMailingContacts(scope(), id);

    expect(rows.map((row) => row.email)).toEqual([
      'seed0@example.test',
      'seed1@example.test',
      'seed2@example.test',
    ]);
    expect(rows[0]).toEqual({
      email: 'seed0@example.test',
      consentedAt: 0,
      consentVersion: VERSION,
      consentText: 'text',
    });
  });

  it('refuses a page size of zero or above 100', async () => {
    const { id } = await create(ana(), 'ana-site');

    await expect(listMailingContacts(scope(), id, { size: 0 })).rejects.toThrow();
    await expect(listMailingContacts(scope(), id, { size: 101 })).rejects.toThrow();
  });

  it('reads the list, the count and the export through the key of the site, never a full scan', async () => {
    const { id } = await create(ana(), 'ana-site');
    const queries: string[] = [];
    const counted = openSiteScope({ d1: countingDatabase(queries), now: () => clock.now });

    await listMailingContacts(counted, id, { size: 5 });
    await countMailingContacts(counted, id);
    await listAllMailingContacts(counted, id);

    expect(queries).toHaveLength(3);
    for (const query of queries) {
      const marks = query.split('?').length - 1;
      const plan = await DB.prepare(`explain query plan ${query}`)
        .bind(id, ...Array.from({ length: marks - 1 }, () => 5))
        .all<{ detail: string }>();
      const details = plan.results.map((row) => row.detail).join(' ');
      expect(details).toMatch(/SEARCH mailing_contacts USING (COVERING )?(INDEX|PRIMARY KEY)/);
      expect(details).not.toMatch(/SCAN mailing_contacts/);
    }
  });
});

describe('removing a contact', () => {
  it('removes one contact of the site and says whether anything was removed', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, 2);
    const target = '01890000-0000-7000-8000-000000000001';

    expect(await deleteMailingContact(scope(), id, target)).toBe(true);
    expect(await deleteMailingContact(scope(), id, target)).toBe(false);
    expect(await total()).toBe(1);
  });

  it('never removes a contact of another site', async () => {
    const first = await create(ana(), 'ana-site');
    const second = await create(bia(), 'bia-site');
    await seed(second.id, 1);

    expect(
      await deleteMailingContact(scope(), first.id, '01890000-0000-7000-8000-000000000000'),
    ).toBe(false);
    expect(await totalOf(second.id)).toBe(1);
  });
});

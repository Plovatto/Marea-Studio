import { LIMITS } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  countTestimonials,
  DbError,
  deleteTestimonial,
  hasTestimonials,
  listApprovedTestimonials,
  listTestimonials,
  openSiteScope,
  setTestimonialStatus,
  storeTestimonial,
} from '../src/index.ts';
import {
  ana,
  bia,
  clock,
  countingDatabase,
  create,
  DB,
  planDetails,
  request,
  rowId,
  scope,
  seedRows,
  START,
  useDatabase,
} from './setup.ts';

useDatabase();

const VERSION = 'fedcba9876543210';

const entry = (index: number, patch: object = {}) => ({
  requestId: request(index),
  author: 'Ana',
  role: 'Owner, Loja',
  text: 'Great service',
  showName: true,
  lang: 'en' as const,
  consentVersion: VERSION,
  consentText: 'May we show your name?',
  ...patch,
});

const statusOf = async (id: string) =>
  (
    await DB.prepare('select status from testimonial_submissions where id = ?')
      .bind(id)
      .first<{ status: string }>()
  )?.status;

const total = async (siteId?: string) =>
  (
    await DB.prepare(
      `select count(*) as total from testimonial_submissions ${siteId === undefined ? '' : 'where site_id = ?'}`,
    )
      .bind(...(siteId === undefined ? [] : [siteId]))
      .first<{ total: number }>()
  )?.total;

const seed = (siteId: string, count: number, status: string, from = 0) =>
  seedRows(count, from, (index) =>
    DB.prepare(
      `insert into testimonial_submissions
        (id, site_id, request_id, status, author, role, text, show_name, lang, consent_version, consent_text, created_at, updated_at)
       values (?, ?, ?, ?, 'Seed', '', 'text', 1, 'en', ?, 'q', 0, 0)`,
    ).bind(rowId(index), siteId, request(index), status, VERSION),
  );

describe('storing a testimonial', () => {
  it('keeps the words, the choice, the consent that was shown and the moment, waiting for review', async () => {
    const { id } = await create(ana(), 'ana-site');

    expect(await storeTestimonial(scope(), id, entry(1, { showName: false, lang: 'pt-BR' }))).toBe(
      'stored',
    );

    expect(await DB.prepare('select * from testimonial_submissions').first()).toMatchObject({
      site_id: id,
      request_id: request(1),
      status: 'pending',
      author: 'Ana',
      role: 'Owner, Loja',
      text: 'Great service',
      show_name: 0,
      lang: 'pt-BR',
      consent_version: VERSION,
      consent_text: 'May we show your name?',
      created_at: START,
      updated_at: START,
    });
  });

  it('answers repeated for the same request id and keeps the first words', async () => {
    const { id } = await create(ana(), 'ana-site');
    await storeTestimonial(scope(), id, entry(1));

    const again = await storeTestimonial(scope(), id, entry(1, { text: 'Edited words' }));

    expect([again, await total()]).toEqual(['repeated', 1]);
    expect(await DB.prepare('select text from testimonial_submissions').first()).toEqual({
      text: 'Great service',
    });
  });

  it('counts the same request id of two sites apart', async () => {
    const first = await create(ana(), 'ana-site');
    const second = await create(bia(), 'bia-site');

    await storeTestimonial(scope(), first.id, entry(1));
    await storeTestimonial(scope(), second.id, entry(1));

    expect(await total()).toBe(2);
  });

  it('stops at 200 waiting and keeps answering repeated to the one that was stored', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, LIMITS.testimonialPending - 1, 'pending');

    const last = await storeTestimonial(scope(), id, entry(9000));
    const over = await storeTestimonial(scope(), id, entry(9001));
    const retried = await storeTestimonial(scope(), id, entry(9000));

    expect([last, over, retried]).toEqual(['stored', 'full', 'repeated']);
    expect(await total()).toBe(LIMITS.testimonialPending);
  });

  it('does not count the approved and the refused toward the 200 waiting', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, 150, 'approved');
    await seed(id, 150, 'refused', 150);

    expect(await storeTestimonial(scope(), id, entry(9000))).toBe('stored');
  });

  it('stops at 1,000 rows of any status', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, LIMITS.testimonialStored, 'refused');

    expect(await storeTestimonial(scope(), id, entry(9000))).toBe('full');
  });

  it('does not count the rows of another site', async () => {
    const first = await create(ana(), 'ana-site');
    const second = await create(bia(), 'bia-site');
    await seed(second.id, LIMITS.testimonialPending, 'pending');

    expect(await storeTestimonial(scope(), first.id, entry(1))).toBe('stored');
  });

  it('looks the request id and the counts up through indexes of the site', async () => {
    const { id } = await create(ana(), 'ana-site');
    const queries: string[] = [];
    const counted = openSiteScope({ d1: countingDatabase(queries), now: () => clock.now });

    await storeTestimonial(counted, id, entry(1));

    expect(queries).toHaveLength(2);
    const plans = await Promise.all(
      queries.map((query) =>
        planDetails(query, (marks) => Array.from({ length: marks }, () => id)),
      ),
    );
    for (const details of plans) expect(details).not.toMatch(/SCAN testimonial_submissions/);
  });

  it.each([
    ['an empty name', { author: '' }],
    ['a name above 80 characters', { author: 'a'.repeat(81) }],
    ['a role above 80 characters', { role: 'a'.repeat(81) }],
    ['an empty text', { text: '' }],
    ['a text above 600 characters', { text: 'a'.repeat(601) }],
    ['a text with a control character', { text: 'bad\u0007text' }],
    ['a version of the wrong size', { consentVersion: 'abc' }],
    ['an empty consent text', { consentText: '' }],
    ['a language that is not on the list', { lang: 'xx' }],
    ['a request id that is too short', { requestId: 'short' }],
    ['a choice that is not a boolean', { showName: 1 }],
    ['an unknown field', { extra: 1 }],
  ])('refuses %s', async (_label, patch) => {
    const { id } = await create(ana(), 'ana-site');

    await expect(storeTestimonial(scope(), id, entry(1, patch))).rejects.toThrow();
    expect(await total()).toBe(0);
  });

  it('takes the exact limits with accents and emoji', async () => {
    const { id } = await create(ana(), 'ana-site');

    const outcome = await storeTestimonial(
      scope(),
      id,
      entry(1, { author: 'ç'.repeat(80), role: 'ã'.repeat(80), text: '😀'.repeat(600) }),
    );

    expect(outcome).toBe('stored');
  });

  it('answers NOT_FOUND for a site that does not exist and refuses an id that is not version 7', async () => {
    await expect(
      storeTestimonial(scope(), '01890000-0000-7000-8000-00000000ffff', entry(1)),
    ).rejects.toEqual(new DbError('NOT_FOUND'));
    await expect(storeTestimonial(scope(), 'not-an-id', entry(1))).rejects.toThrow();
  });

  it('is refused by the table itself for a status or a choice that is not allowed', async () => {
    const { id } = await create(ana(), 'ana-site');
    const raw = (status: string, show: number) =>
      DB.prepare(
        `insert into testimonial_submissions
          (id, site_id, request_id, status, author, role, text, show_name, lang, consent_version, consent_text, created_at, updated_at)
         values ('01890000-0000-7000-8000-000000000001', ?, ?, ?, 'A', '', 't', ?, 'en', ?, 'q', 0, 0)`,
      )
        .bind(id, request(1), status, show, VERSION)
        .run();

    await expect(raw('published', 1)).rejects.toThrow();
    await expect(raw('pending', 2)).rejects.toThrow();
    await expect(raw('pending', 0)).resolves.toBeDefined();
  });

  it('goes away with the site', async () => {
    const { id } = await create(ana(), 'ana-site');
    await storeTestimonial(scope(), id, entry(1));

    await DB.prepare('delete from sites where id = ?').bind(id).run();

    expect(await total()).toBe(0);
  });
});

describe('the state machine', () => {
  const stored = async (siteId: string, status = 'pending') => {
    await seed(siteId, 1, status);
    return rowId(0);
  };

  it('moves a waiting testimonial to approved', async () => {
    const { id } = await create(ana(), 'ana-site');
    const target = await stored(id);

    expect(await setTestimonialStatus(scope(), id, target, 'approved')).toBe('changed');
    expect(await statusOf(target)).toBe('approved');
  });

  it('refuses an approved testimonial only when the move was confirmed', async () => {
    const { id } = await create(ana(), 'ana-site');
    const target = await stored(id, 'approved');

    expect(await setTestimonialStatus(scope(), id, target, 'refused')).toBe('conflict');
    expect(await statusOf(target)).toBe('approved');
    expect(await setTestimonialStatus(scope(), id, target, 'refused', true)).toBe('changed');
    expect(await statusOf(target)).toBe('refused');
  });

  it('refuses a testimonial that changed under a stale page and never approves a refused one', async () => {
    const { id } = await create(ana(), 'ana-site');
    const target = await stored(id, 'refused');

    expect(await setTestimonialStatus(scope(), id, target, 'approved')).toBe('conflict');
    expect(await setTestimonialStatus(scope(), id, target, 'approved', true)).toBe('conflict');
    expect(await statusOf(target)).toBe('refused');
  });

  it('refuses a waiting testimonial straight away', async () => {
    const { id } = await create(ana(), 'ana-site');
    const target = await stored(id);

    expect(await setTestimonialStatus(scope(), id, target, 'refused')).toBe('changed');
  });

  it('never leaves refused and never repeats a move', async () => {
    const { id } = await create(ana(), 'ana-site');
    const target = await stored(id, 'refused');

    expect(await setTestimonialStatus(scope(), id, target, 'refused')).toBe('unchanged');
    expect(await setTestimonialStatus(scope(), id, target, 'refused', true)).toBe('unchanged');
    expect(await statusOf(target)).toBe('refused');
  });

  it('leaves an approved testimonial approved when it is approved again', async () => {
    const { id } = await create(ana(), 'ana-site');
    const target = await stored(id, 'approved');

    expect(await setTestimonialStatus(scope(), id, target, 'approved')).toBe('unchanged');
    expect(await statusOf(target)).toBe('approved');
  });

  it('answers missing for an id that does not exist and for a testimonial of another site', async () => {
    const first = await create(ana(), 'ana-site');
    const second = await create(bia(), 'bia-site');
    const target = await stored(second.id);

    expect(await setTestimonialStatus(scope(), first.id, target, 'approved')).toBe('missing');
    expect(await setTestimonialStatus(scope(), first.id, rowId(77), 'refused')).toBe('missing');
    expect(await statusOf(target)).toBe('pending');
  });

  it('refuses a target that is not approved or refused', async () => {
    const { id } = await create(ana(), 'ana-site');
    const target = await stored(id);

    // @ts-expect-error pending is not a target of a move
    await expect(setTestimonialStatus(scope(), id, target, 'pending')).rejects.toThrow();
  });

  it('keeps the moment of the change apart from the moment of arrival', async () => {
    const { id } = await create(ana(), 'ana-site');
    const target = await stored(id);
    clock.now = START + 5000;

    await setTestimonialStatus(scope(), id, target, 'approved');

    expect(
      await DB.prepare('select created_at, updated_at from testimonial_submissions').first(),
    ).toEqual({ created_at: 0, updated_at: START + 5000 });
    clock.now = START;
  });
});

describe('reading and removing', () => {
  it('pages newest first with a cursor, with the choice as a boolean', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, 7, 'pending');

    const first = await listTestimonials(scope(), id, { size: 5 });
    const second = await listTestimonials(scope(), id, {
      size: 5,
      ...(first.next ? { before: first.next } : {}),
    });

    expect(first.testimonials.map((row) => row.id)).toEqual([6, 5, 4, 3, 2].map(rowId));
    expect(second.testimonials.map((row) => row.id)).toEqual([1, 0].map(rowId));
    expect(second.next).toBeNull();
    expect(first.testimonials[0]).toMatchObject({ showName: true, status: 'pending', role: '' });
  });

  it('refuses a page size of zero or above 100 and a cursor that is not version 7', async () => {
    const { id } = await create(ana(), 'ana-site');

    await expect(listTestimonials(scope(), id, { size: 0 })).rejects.toThrow();
    await expect(listTestimonials(scope(), id, { size: 101 })).rejects.toThrow();
    await expect(
      listTestimonials(scope(), id, { size: 5, before: '0189aaaa-0000-4000-8000-000000000000' }),
    ).rejects.toThrow();
  });

  it('lists only the approved ones, never more than 100, and counts every status', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, 110, 'approved');
    await seed(id, 3, 'pending', 110);
    await seed(id, 2, 'refused', 113);

    const { testimonials: approved, more } = await listApprovedTestimonials(scope(), id);

    expect(approved).toHaveLength(LIMITS.testimonialApprovedList);
    expect(more).toBe(true);
    expect(approved.every((row) => row.status === 'approved')).toBe(true);
    expect(await countTestimonials(scope(), id)).toEqual({ pending: 3, approved: 110, refused: 2 });
  });

  it('stops counting each status at the cap', async () => {
    const { id } = await create(ana(), 'ana-site');
    const other = await create(bia(), 'bia-site');
    await seed(id, 120, 'approved');
    await seed(id, 4, 'pending', 500);
    await seed(id, 2, 'refused', 600);
    await seed(other.id, 130, 'approved', 700);

    expect(await countTestimonials(scope(), id, 100)).toEqual({
      pending: 4,
      approved: 100,
      refused: 2,
    });
    expect(await countTestimonials(scope(), id)).toEqual({ pending: 4, approved: 120, refused: 2 });
  });

  it('leaves out the ones already added and says only when more are waiting after the limit', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, LIMITS.testimonialApprovedList + 2, 'approved');
    const itemId = (index: number) => rowId(index).replaceAll('-', '').slice(12);
    const added = [LIMITS.testimonialApprovedList + 1, LIMITS.testimonialApprovedList].map(itemId);

    const { testimonials, more } = await listApprovedTestimonials(scope(), id, added);

    expect(more).toBe(false);
    expect(testimonials).toHaveLength(LIMITS.testimonialApprovedList);
    expect(testimonials.map((row) => row.id)).not.toContain(
      rowId(LIMITS.testimonialApprovedList + 1),
    );
    expect(testimonials[0]?.id).toBe(rowId(LIMITS.testimonialApprovedList - 1));
    expect(testimonials.at(-1)?.id).toBe(rowId(0));
  });

  it('never lists, counts or removes the testimonials of another site', async () => {
    const first = await create(ana(), 'ana-site');
    const second = await create(bia(), 'bia-site');
    await seed(second.id, 3, 'approved');

    expect((await listTestimonials(scope(), first.id, { size: 5 })).testimonials).toEqual([]);
    expect(await listApprovedTestimonials(scope(), first.id)).toEqual({
      testimonials: [],
      more: false,
    });
    expect(await countTestimonials(scope(), first.id)).toEqual({
      pending: 0,
      approved: 0,
      refused: 0,
    });
    expect(await hasTestimonials(scope(), first.id)).toBe(false);
    expect(await hasTestimonials(scope(), second.id)).toBe(true);
    expect(await deleteTestimonial(scope(), first.id, rowId(0))).toBe('missing');
    expect(await deleteTestimonial(scope(), first.id, rowId(0), true)).toBe('missing');
    expect(await total(second.id)).toBe(3);
  });

  it('removes a waiting testimonial, and an approved or refused one only when confirmed', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, 1, 'pending');
    await seed(id, 1, 'approved', 1);
    await seed(id, 1, 'refused', 2);

    expect(await deleteTestimonial(scope(), id, rowId(0))).toBe('deleted');
    expect(await deleteTestimonial(scope(), id, rowId(0))).toBe('missing');
    expect(await deleteTestimonial(scope(), id, rowId(1))).toBe('conflict');
    expect(await deleteTestimonial(scope(), id, rowId(2))).toBe('conflict');
    expect(await total()).toBe(2);
    expect(await deleteTestimonial(scope(), id, rowId(1), true)).toBe('deleted');
    expect(await deleteTestimonial(scope(), id, rowId(2), true)).toBe('deleted');
    expect(await total()).toBe(0);
  });

  it('reads the list, the approved ones and the counts through the keys of the site, never a full scan', async () => {
    const { id } = await create(ana(), 'ana-site');
    const queries: string[] = [];
    const counted = openSiteScope({ d1: countingDatabase(queries), now: () => clock.now });

    await listTestimonials(counted, id, { size: 5 });
    await listApprovedTestimonials(counted, id);
    await listApprovedTestimonials(counted, id, ['abc']);
    await countTestimonials(counted, id, 100);
    await hasTestimonials(counted, id);

    expect(queries).toHaveLength(7);
    const plans = await Promise.all(
      queries.map((query) =>
        planDetails(query, (marks) => [id, ...Array.from({ length: marks - 1 }, () => 5)]),
      ),
    );
    for (const details of plans) {
      expect(details).toMatch(
        /SEARCH testimonial_submissions USING (COVERING )?(INDEX|PRIMARY KEY)/,
      );
      expect(details).not.toMatch(/SCAN testimonial_submissions/);
    }
  });
});

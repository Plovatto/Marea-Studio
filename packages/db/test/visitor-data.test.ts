import { describe, expect, it } from 'vitest';
import {
  deleteVisitorData,
  findVisitorData,
  storeMailingContact,
  storeTestimonial,
  VISITOR_KINDS,
  VISITOR_LIST_CAP,
  visitorLookupSchema,
} from '../src/index.ts';
import { ana, bia, create, DB, request, rowId, scope, useDatabase } from './setup.ts';

useDatabase();

const QUARTER = 15 * 60 * 1000;

const START_AT = Math.floor(Date.UTC(2026, 5, 10, 12) / QUARTER) * QUARTER;

const message = (siteId: string, index: number, answers: Record<string, string>) =>
  DB.prepare(
    `insert into form_messages (id, site_id, request_id, status, answers, size, created_at, updated_at)
     values (?, ?, ?, 'new', ?, 10, 0, 0)`,
  )
    .bind(rowId(index), siteId, request(index), JSON.stringify(answers))
    .run();

const guest = (
  siteId: string,
  index: number,
  { phone = '', email = '', name = 'Guest' }: { phone?: string; email?: string; name?: string },
) =>
  DB.batch([
    DB.prepare(
      `insert into bookings (id, site_id, request_id, service_id, service_name, minutes, start_at, status, name, phone, email, created_at, updated_at)
       values (?, ?, ?, 'service001a', 'Consulta', 15, ?, 'confirmed', ?, ?, ?, 0, 0)`,
    ).bind(rowId(index), siteId, request(index), START_AT + index * QUARTER, name, phone, email),
    DB.prepare('insert into booking_slots (site_id, time, booking_id) values (?, ?, ?)').bind(
      siteId,
      START_AT + index * QUARTER,
      rowId(index),
    ),
  ]);

const seedMany = (siteId: string, total: number) =>
  DB.batch(
    Array.from({ length: total }, (_unused, index) =>
      DB.prepare(
        `insert into bookings (id, site_id, request_id, service_id, service_name, minutes, start_at, status, name, phone, email, created_at, updated_at)
         values (?, ?, ?, 'service001a', 'Consulta', 15, ?, 'declined', 'Guest', '', 'many@example.com', 0, 0)`,
      ).bind(rowId(index), siteId, request(index), START_AT + index * QUARTER),
    ),
  );

const subscriber = async (
  siteId: string,
  index: number,
  { name, email, status = 'active' }: { name: string; email: string; status?: string },
) => {
  await DB.batch([
    DB.prepare(
      `insert into subscribers (id, site_id, plan_id, cycle, amount_minor, currency, name, email, status, status_at, asaas_customer_id, asaas_subscription_id, created_at, updated_at)
       values (?, ?, 'basic00001', 'month', 4990, 'BRL', ?, ?, ?, 0, 'cus_1', ?, ?, ?)`,
    ).bind(rowId(index), siteId, name, email, status, `sub_${String(index)}`, index, index),
    DB.prepare(
      `insert into charges (site_id, asaas_payment_id, subscriber_id, status, amount_minor, due_date, event_at, created_at, updated_at)
       values (?, ?, ?, 'paid', 4990, '2026-06-01', 1, 1, 1)`,
    ).bind(siteId, `pay_${String(index)}`, rowId(index)),
  ]);
};

const everything = (data: Awaited<ReturnType<typeof findVisitorData>>) =>
  VISITOR_KINDS.flatMap((kind) => data[kind].map((row) => ({ kind, id: row.id })));

const eraseAll = async (siteId: string, lookup: object, page = 0) =>
  deleteVisitorData(
    scope(),
    siteId,
    lookup,
    page,
    everything(await findVisitorData(scope(), siteId, lookup, page)),
  );

const join = (siteId: string, email: string, index: number) =>
  storeMailingContact(scope(), siteId, {
    requestId: request(index),
    email,
    consentText: 'I agree.',
    consentVersion: '0123456789abcdef',
  });

const praise = (siteId: string, author: string, index: number) =>
  storeTestimonial(scope(), siteId, {
    requestId: request(index),
    author,
    role: '',
    text: 'Great',
    showName: true,
    lang: 'en',
    consentVersion: 'fedcba9876543210',
    consentText: 'May we show your name?',
  });

const count = async (table: string, siteId?: string) =>
  (
    await DB.prepare(`select count(*) as total from ${table} ${siteId ? 'where site_id = ?' : ''}`)
      .bind(...(siteId ? [siteId] : []))
      .first<{ total: number }>()
  )?.total;

async function seedVisitor() {
  const mine = await create(ana(), 'ana-site');
  const other = await create(bia(), 'bia-site');
  await join(mine.id, 'visitor@example.com', 1);
  await join(mine.id, 'someone@example.com', 2);
  await join(other.id, 'visitor@example.com', 3);
  await message(mine.id, 1, { a: 'Visitor', b: 'Visitor@Example.com', c: 'Hello' });
  await message(mine.id, 2, { a: 'Other', b: 'xvisitor@example.com' });
  await message(mine.id, 3, { a: 'Phone', b: '+55 (11) 91234-5678' });
  await message(other.id, 4, { b: 'visitor@example.com' });
  await guest(mine.id, 1, { email: 'VISITOR@example.com' });
  await guest(mine.id, 2, { phone: '55 11 91234.5678', name: 'Same phone' });
  await guest(mine.id, 3, { phone: '55 11 99999-0000', email: 'else@example.com' });
  await guest(other.id, 4, { email: 'visitor@example.com' });
  await praise(mine.id, 'Visitor Name', 1);
  await praise(mine.id, 'Another', 2);
  await praise(other.id, 'visitor name', 3);
  return { mine: mine.id, other: other.id };
}

describe('visitor lookup', () => {
  it('needs an e-mail, a phone or a name, and ignores blank fields', () => {
    expect(visitorLookupSchema.safeParse({}).success).toBe(false);
    expect(visitorLookupSchema.safeParse({ email: ' ', phone: '', name: '' }).success).toBe(false);
    expect(visitorLookupSchema.parse({ email: ' Ana@Example.com ', phone: '' })).toEqual({
      email: 'ana@example.com',
    });
    expect(visitorLookupSchema.parse({ name: ' Ana Silva ' })).toEqual({ name: 'Ana Silva' });
  });

  it('keeps only the digits of a phone and refuses a short, long or odd one', () => {
    expect(visitorLookupSchema.parse({ phone: '+55 (11) 91234-5678' })).toEqual({
      phone: '5511912345678',
    });
    for (const phone of ['1234', '1234567890123456', 'call me', '12345; drop']) {
      expect(visitorLookupSchema.safeParse({ phone }).success, phone).toBe(false);
    }
  });

  it('refuses unknown fields and a bad e-mail', () => {
    expect(visitorLookupSchema.safeParse({ email: 'ana@example.com', extra: 1 }).success).toBe(
      false,
    );
    expect(visitorLookupSchema.safeParse({ email: 'not-an-email' }).success).toBe(false);
  });
});

describe('finding the data of a visitor', () => {
  it('finds the e-mail in the list, the bookings and the messages of that site only', async () => {
    const { mine } = await seedVisitor();

    const data = await findVisitorData(scope(), mine, { email: 'Visitor@example.com' });

    expect(data.mailing.map((row) => row.email)).toEqual(['visitor@example.com']);
    expect(data.bookings.map((row) => row.id)).toEqual([rowId(1)]);
    expect(data.messages.map((row) => row.id)).toEqual([rowId(1)]);
    expect(data.messages[0]?.answers).toEqual({
      a: 'Visitor',
      b: 'Visitor@Example.com',
      c: 'Hello',
    });
    expect(data.testimonials).toEqual([]);
    expect(data.more).toBe(false);
  });

  it('does not match a longer address that merely contains the e-mail', async () => {
    const { mine } = await seedVisitor();

    const data = await findVisitorData(scope(), mine, { email: 'visitor@example.com' });

    expect(data.messages.map((row) => row.id)).toEqual([rowId(1)]);
  });

  it('finds a phone typed in any format in bookings and messages', async () => {
    const { mine } = await seedVisitor();

    const data = await findVisitorData(scope(), mine, { phone: '5511912345678' });

    expect(data.bookings.map((row) => row.id)).toEqual([rowId(2)]);
    expect(data.messages.map((row) => row.id)).toEqual([rowId(3)]);
    expect(data.mailing).toEqual([]);
  });

  it('finds testimonials by the exact name, ignoring case, and nothing else by name', async () => {
    const { mine } = await seedVisitor();

    const data = await findVisitorData(scope(), mine, { name: 'visitor NAME' });

    expect(data.testimonials.map((row) => row.author)).toEqual(['Visitor Name']);
    expect(data.mailing).toEqual([]);
    expect(data.bookings).toEqual([]);
    expect(data.messages).toEqual([]);
  });

  it('finds nothing in a site that holds none of it', async () => {
    const { other } = await seedVisitor();
    const empty = await create(ana(), 'ana-empty');

    const data = await findVisitorData(scope(), empty.id, { email: 'visitor@example.com' });

    expect(data).toEqual({
      mailing: [],
      bookings: [],
      messages: [],
      testimonials: [],
      subscribers: [],
      more: false,
      scanLimited: false,
    });
    expect(
      (await findVisitorData(scope(), other, { email: 'visitor@example.com' })).mailing,
    ).toHaveLength(1);
  });

  it('refuses a lookup without a field and a site id that is not an id', async () => {
    const { mine } = await seedVisitor();

    await expect(findVisitorData(scope(), mine, {})).rejects.toThrow();
    await expect(findVisitorData(scope(), 'x', { email: 'a@b.co' })).rejects.toThrow();
  });

  it('caps each list and says there is more', async () => {
    const { id } = await create(ana(), 'ana-site');
    const total = VISITOR_LIST_CAP + 1;
    await seedMany(id, total);

    const data = await findVisitorData(scope(), id, { email: 'many@example.com' });

    expect(data.bookings).toHaveLength(VISITOR_LIST_CAP);
    expect(data.more).toBe(true);
  });
});

describe('subscribers of the plans', () => {
  it('finds a subscriber by e-mail or by name with the charges, in that site only', async () => {
    const { mine, other } = await seedVisitor();
    await subscriber(mine, 1, { name: 'Maria Souza', email: 'maria@example.test' });
    await subscriber(other, 2, { name: 'Maria Souza', email: 'maria@example.test' });

    const byEmail = await findVisitorData(scope(), mine, { email: 'MARIA@example.test' });
    const byName = await findVisitorData(scope(), mine, { name: 'maria souza' });

    expect(byEmail.subscribers.map((row) => row.id)).toEqual([rowId(1)]);
    expect(byEmail.subscribers[0]?.charges).toEqual([
      { asaasPaymentId: 'pay_1', status: 'paid', amountMinor: 4990, dueDate: '2026-06-01' },
    ]);
    expect(byName.subscribers.map((row) => row.id)).toEqual([rowId(1)]);
  });

  it('refuses to delete a subscriber that is not canceled and keeps the charges', async () => {
    const { mine } = await seedVisitor();
    await subscriber(mine, 1, { name: 'Maria Souza', email: 'maria@example.test' });
    const result = await eraseAll(mine, { email: 'maria@example.test' });

    expect(result.removed.subscribers).toBe(0);
    expect(result.refused).toBe(1);
    expect(await count('subscribers', mine)).toBe(1);
    expect(await count('charges', mine)).toBe(1);
  });

  it('deletes a canceled subscriber with the charges and nothing of another person', async () => {
    const { mine } = await seedVisitor();
    await subscriber(mine, 1, {
      name: 'Maria Souza',
      email: 'maria@example.test',
      status: 'canceled',
    });
    await subscriber(mine, 2, {
      name: 'Other Person',
      email: 'other@example.test',
      status: 'canceled',
    });
    const result = await eraseAll(mine, { email: 'maria@example.test' });

    expect(result.removed.subscribers).toBe(1);
    expect(result.refused).toBe(0);
    expect(await count('subscribers', mine)).toBe(1);
    expect(await count('charges', mine)).toBe(1);
  });
});

describe('names with accents, capitals and other scripts', () => {
  it.each([
    ['Érica Lima', 'erica lima'],
    ['ÂNGELA', 'Ângela'],
    ['João da Silva', 'JOÃO DA SILVA'],
    ['Иван Петров', 'ИВАН ПЕТРОВ'],
    ['Владимир', 'владимир'],
    ['김민준', '김민준'],
    ['ŁUKASZ', 'Łukasz'],
  ])('finds a testimonial of %s typed as %s', async (author, typed) => {
    const { id } = await create(ana(), 'ana-site');
    await praise(id, author, 1);
    await praise(id, 'Someone Else', 2);

    const data = await findVisitorData(scope(), id, { name: typed });

    expect(data.testimonials.map((row) => row.author)).toEqual([author]);
  });

  it('finds a subscriber by the folded name and not by a part of it', async () => {
    const { id } = await create(ana(), 'ana-site');
    await subscriber(id, 1, { name: 'Ângela Maria', email: 'a@example.test' });
    await subscriber(id, 2, { name: 'Иван', email: 'i@example.test' });

    expect((await findVisitorData(scope(), id, { name: 'angela maria' })).subscribers).toHaveLength(
      1,
    );
    expect((await findVisitorData(scope(), id, { name: 'ИВАН' })).subscribers).toHaveLength(1);
    expect((await findVisitorData(scope(), id, { name: 'angela' })).subscribers).toHaveLength(0);
  });
});

describe('phones in local and international form', () => {
  it('finds a booking stored with the country code by the local number', async () => {
    const { id } = await create(ana(), 'ana-site');
    await guest(id, 1, { phone: '+5511912345678' });
    await guest(id, 2, { phone: '+5511999990000' });

    const data = await findVisitorData(scope(), id, { phone: '(11) 91234-5678' });

    expect(data.bookings.map((row) => row.id)).toEqual([rowId(1)]);
  });

  it('finds a message typed in local form by the number with the country code', async () => {
    const { id } = await create(ana(), 'ana-site');
    await message(id, 1, { phone: '(11) 91234-5678' });
    await message(id, 2, { phone: '(11) 99999-0000' });

    const data = await findVisitorData(scope(), id, { phone: '+55 11 91234-5678' });

    expect(data.messages.map((row) => row.id)).toEqual([rowId(1)]);
  });

  it('does not match two different numbers that share only the end', async () => {
    const { id } = await create(ana(), 'ana-site');
    await guest(id, 1, { phone: '+5511912345678' });

    expect((await findVisitorData(scope(), id, { phone: '21912345678' })).bookings).toHaveLength(0);
    expect((await findVisitorData(scope(), id, { phone: '11912345679' })).bookings).toHaveLength(0);
    expect((await findVisitorData(scope(), id, { phone: '11912345678' })).bookings).toHaveLength(1);
  });
});

describe('pages of a search', () => {
  it('reaches the rows past the first hundred on the next page', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seedMany(id, VISITOR_LIST_CAP + 5);

    const first = await findVisitorData(scope(), id, { email: 'many@example.com' }, 0);
    const second = await findVisitorData(scope(), id, { email: 'many@example.com' }, 1);

    expect(first.bookings).toHaveLength(VISITOR_LIST_CAP);
    expect(first.more).toBe(true);
    expect(second.bookings).toHaveLength(5);
    expect(second.more).toBe(false);
    expect(new Set([...first.bookings, ...second.bookings].map((row) => row.id)).size).toBe(
      VISITOR_LIST_CAP + 5,
    );
    await expect(findVisitorData(scope(), id, { email: 'many@example.com' }, 99)).rejects.toThrow();
  });
});

describe('deleting the data of a visitor', () => {
  it('removes only the rows that were picked, in that site, with the booking quarters', async () => {
    const { mine, other } = await seedVisitor();
    const data = await findVisitorData(scope(), mine, { email: 'visitor@example.com' });

    const result = await deleteVisitorData(
      scope(),
      mine,
      { email: 'visitor@example.com' },
      0,
      everything(data),
    );

    expect(result).toEqual({
      removed: { mailing: 1, bookings: 1, messages: 1, testimonials: 0, subscribers: 0 },
      refused: 0,
      more: false,
    });
    expect(await count('mailing_contacts', mine)).toBe(1);
    expect(await count('bookings', mine)).toBe(2);
    expect(await count('booking_slots', mine)).toBe(2);
    expect(await count('form_messages', mine)).toBe(2);
    expect(await count('testimonial_submissions', mine)).toBe(2);
    expect(await count('mailing_contacts', other)).toBe(1);
    expect(await count('bookings', other)).toBe(1);
    expect(await count('form_messages', other)).toBe(1);
    expect(await count('testimonial_submissions', other)).toBe(1);
  });

  it('deletes nothing that was not picked, even if the search finds it', async () => {
    const { mine } = await seedVisitor();
    const data = await findVisitorData(scope(), mine, { email: 'visitor@example.com' });

    const result = await deleteVisitorData(scope(), mine, { email: 'visitor@example.com' }, 0, [
      { kind: 'bookings', id: data.bookings[0]?.id ?? '' },
    ]);

    expect(result.removed).toEqual({
      mailing: 0,
      bookings: 1,
      messages: 0,
      testimonials: 0,
      subscribers: 0,
    });
    expect(await count('mailing_contacts', mine)).toBe(2);
    expect(await count('form_messages', mine)).toBe(3);
  });

  it('ignores a pick that is not in the result: another visitor, another site, a wrong kind', async () => {
    const { mine, other } = await seedVisitor();

    const result = await deleteVisitorData(scope(), mine, { email: 'visitor@example.com' }, 0, [
      { kind: 'mailing', id: rowId(2) },
      { kind: 'bookings', id: rowId(2) },
      { kind: 'messages', id: rowId(4) },
      { kind: 'testimonials', id: rowId(1) },
    ]);

    expect(Object.values(result.removed).reduce((sum, amount) => sum + amount, 0)).toBe(0);
    expect(await count('mailing_contacts')).toBe(3);
    expect(await count('form_messages', other)).toBe(1);
    await expect(
      deleteVisitorData(scope(), mine, { email: 'visitor@example.com' }, 0, [
        { kind: 'other', id: 'x' },
      ]),
    ).rejects.toThrow();
  });

  it('removes a testimonial by name and a phone in bookings and messages', async () => {
    const { mine } = await seedVisitor();
    const byName = { name: 'Visitor Name' };
    const byPhone = { phone: '+5511912345678' };

    const first = await deleteVisitorData(
      scope(),
      mine,
      byName,
      0,
      everything(await findVisitorData(scope(), mine, byName)),
    );
    const second = await deleteVisitorData(
      scope(),
      mine,
      byPhone,
      0,
      everything(await findVisitorData(scope(), mine, byPhone)),
    );

    expect(first.removed.testimonials).toBe(1);
    expect(second.removed).toEqual({
      mailing: 0,
      bookings: 1,
      messages: 1,
      testimonials: 0,
      subscribers: 0,
    });
    expect(await count('testimonial_submissions', mine)).toBe(1);
  });

  it('does nothing the second time and in a site that holds nothing', async () => {
    const { mine } = await seedVisitor();
    const empty = await create(ana(), 'ana-empty');
    const lookup = { email: 'visitor@example.com' };
    const picks = everything(await findVisitorData(scope(), mine, lookup));

    await deleteVisitorData(scope(), mine, lookup, 0, picks);
    const again = await deleteVisitorData(scope(), mine, lookup, 0, picks);
    const none = await deleteVisitorData(scope(), empty.id, lookup, 0, picks);

    expect(Object.values(again.removed).reduce((sum, amount) => sum + amount, 0)).toBe(0);
    expect(none.removed).toEqual(again.removed);
  });

  it('removes more rows than fit in one statement, page by page', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seedMany(id, VISITOR_LIST_CAP + 20);
    const lookup = { email: 'many@example.com' };

    const first = await eraseAll(id, lookup);
    const second = await eraseAll(id, lookup);

    expect(first.removed.bookings).toBe(VISITOR_LIST_CAP);
    expect(first.more).toBe(true);
    expect(second.removed.bookings).toBe(20);
    expect(second.more).toBe(false);
    expect(await count('bookings')).toBe(0);
  });
});

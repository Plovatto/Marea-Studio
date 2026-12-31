import { LIMITS, nameWords, newsletterEmailSchema, phoneDigits } from '@marea/schema';
import { and, asc, desc, eq, inArray, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { batch, type SiteScope } from '../context.ts';
import { siteIdSchema } from '../ids.ts';
import { withoutPhoneSeparators } from '../phone-sql.ts';
import {
  bookings,
  charges,
  formMessages,
  mailingContacts,
  subscribers,
  testimonialSubmissions,
} from '../schema/index.ts';
import { MESSAGE_COLUMNS } from './form-messages.ts';

export const VISITOR_LIST_CAP = 100;

const VISITOR_MAX_PAGE = 49;

export const VISITOR_KINDS = [
  'mailing',
  'bookings',
  'messages',
  'testimonials',
  'subscribers',
] as const;

export type VisitorKind = (typeof VISITOR_KINDS)[number];

export const ERASABLE_SUBSCRIBER_STATUS = 'canceled';

const IDS_PER_STATEMENT = 50;

const NAME_SCAN_CAP = 2000;

const PHONE_TAIL = 8;

const MIN_PHONE_DIGITS = LIMITS.contactPhoneMin;

const MAX_PHONE_DIGITS = 15;

const PHONE_SHAPE = /^\+?[\d\s().-]+$/u;

const optionalField = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    schema.optional(),
  );

export const visitorLookupSchema = z
  .strictObject({
    email: optionalField(newsletterEmailSchema),
    phone: optionalField(
      z
        .string()
        .max(LIMITS.contactPhoneMax)
        .refine((typed) => PHONE_SHAPE.test(typed.trim()))
        .transform(phoneDigits)
        .pipe(z.string().min(MIN_PHONE_DIGITS).max(MAX_PHONE_DIGITS)),
    ),
    name: optionalField(z.string().trim().min(1).max(LIMITS.bookingName)),
  })
  .refine(
    ({ email, phone, name }) => email !== undefined || phone !== undefined || name !== undefined,
  );

export type VisitorLookup = z.output<typeof visitorLookupSchema>;

export const visitorPageSchema = z.coerce.number().int().min(0).max(VISITOR_MAX_PAGE);

export const visitorPickSchema = z.strictObject({
  kind: z.enum(VISITOR_KINDS),
  id: z.string().min(1).max(64),
});

const answersSchema = z.record(z.string(), z.string());

const foldedName = (text: string) => nameWords(text).join(' ');

function samePhone(first: string, second: string) {
  if (first === second) return true;
  const shorter = first.length <= second.length ? first : second;
  const longer = shorter === first ? second : first;
  return shorter.length >= PHONE_TAIL && longer.endsWith(shorter);
}

const tailOf = (digits: string) =>
  digits.length >= PHONE_TAIL ? digits.slice(-PHONE_TAIL) : digits;

function visitorAnswers(raw: string, { email, phone }: VisitorLookup) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return undefined;
  }
  const answers = answersSchema.safeParse(parsed);
  if (!answers.success) return undefined;
  const mine = Object.values(answers.data).some(
    (value) =>
      (email !== undefined && value.trim().toLowerCase() === email) ||
      (phone !== undefined &&
        PHONE_SHAPE.test(value.trim()) &&
        samePhone(phoneDigits(value), phone)),
  );
  return mine ? answers.data : undefined;
}

const OR = sql` or `;

const anyOf = (tests: SQL[]): SQL | undefined =>
  tests.length === 0 ? undefined : sql`(${sql.join(tests, OR)})`;

function messageCandidates({ email, phone }: VisitorLookup): SQL | undefined {
  const tests: SQL[] = [];
  if (email !== undefined) tests.push(sql`instr(lower(${formMessages.answers}), ${email}) > 0`);
  if (phone !== undefined) {
    tests.push(sql`instr(${withoutPhoneSeparators('answers')}, ${tailOf(phone)}) > 0`);
  }
  return anyOf(tests);
}

function guestMatch({ email, phone }: VisitorLookup): SQL | undefined {
  const tests: SQL[] = [];
  if (email !== undefined) tests.push(sql`(email <> '' and lower(email) = ${email})`);
  if (phone !== undefined) {
    const stored = withoutPhoneSeparators('phone');
    const same =
      phone.length >= PHONE_TAIL
        ? sql`substr(${stored}, -${PHONE_TAIL}) = ${tailOf(phone)}`
        : sql`${stored} = ${phone}`;
    tests.push(sql`(phone <> '' and ${same})`);
  }
  return anyOf(tests);
}

const chunks = (ids: readonly string[]): string[][] =>
  Array.from({ length: Math.ceil(ids.length / IDS_PER_STATEMENT) }, (_unused, index) =>
    ids.slice(index * IDS_PER_STATEMENT, (index + 1) * IDS_PER_STATEMENT),
  );

const readSubscriberChunk = async (scope: SiteScope, site: string, ids: readonly string[]) => ({
  people: await scope.db
    .select({
      id: subscribers.id,
      name: subscribers.name,
      email: subscribers.email,
      status: subscribers.status,
      planId: subscribers.planId,
      cycle: subscribers.cycle,
      amountMinor: subscribers.amountMinor,
      createdAt: subscribers.createdAt,
    })
    .from(subscribers)
    .where(and(eq(subscribers.siteId, site), inArray(subscribers.id, [...ids]))),
  owed: await scope.db
    .select({
      subscriberId: charges.subscriberId,
      asaasPaymentId: charges.asaasPaymentId,
      status: charges.status,
      amountMinor: charges.amountMinor,
      dueDate: charges.dueDate,
    })
    .from(charges)
    .where(and(eq(charges.siteId, site), inArray(charges.subscriberId, [...ids])))
    .orderBy(asc(charges.dueDate)),
});

async function readSubscribers(scope: SiteScope, site: string, ids: readonly string[]) {
  const parts = await Promise.all(
    chunks(ids).map((part) => readSubscriberChunk(scope, site, part)),
  );
  const people = parts.flatMap((part) => part.people);
  const owed = parts.flatMap((part) => part.owed);
  return people
    .toSorted((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id))
    .map((person) => ({
      ...person,
      charges: owed
        .filter((charge) => charge.subscriberId === person.id)
        .map(({ asaasPaymentId, status, amountMinor, dueDate }) => ({
          asaasPaymentId,
          status,
          amountMinor,
          dueDate,
        })),
    }));
}

async function findSubscribers(
  scope: SiteScope,
  site: string,
  lookup: VisitorLookup,
  until: number,
) {
  const found = new Set<string>();
  let scanLimited = false;
  if (lookup.email !== undefined) {
    const rows = await scope.db
      .select({ id: subscribers.id })
      .from(subscribers)
      .where(and(eq(subscribers.siteId, site), sql`lower(${subscribers.email}) = ${lookup.email}`))
      .limit(until);
    for (const row of rows) found.add(row.id);
  }
  if (lookup.name !== undefined) {
    const wanted = foldedName(lookup.name);
    const rows = await scope.db
      .select({ id: subscribers.id, name: subscribers.name })
      .from(subscribers)
      .where(eq(subscribers.siteId, site))
      .orderBy(asc(subscribers.id))
      .limit(NAME_SCAN_CAP + 1);
    scanLimited = rows.length > NAME_SCAN_CAP;
    for (const row of rows.slice(0, NAME_SCAN_CAP)) {
      if (foldedName(row.name) === wanted) found.add(row.id);
    }
  }
  return { rows: await readSubscribers(scope, site, [...found]), scanLimited };
}

async function findTestimonials(scope: SiteScope, site: string, lookup: VisitorLookup) {
  if (lookup.name === undefined) return [];
  const wanted = foldedName(lookup.name);
  const rows = await scope.db
    .select({
      id: testimonialSubmissions.id,
      status: testimonialSubmissions.status,
      author: testimonialSubmissions.author,
      role: testimonialSubmissions.role,
      text: testimonialSubmissions.text,
      lang: testimonialSubmissions.lang,
      consentText: testimonialSubmissions.consentText,
      consentVersion: testimonialSubmissions.consentVersion,
      createdAt: testimonialSubmissions.createdAt,
    })
    .from(testimonialSubmissions)
    .where(eq(testimonialSubmissions.siteId, site))
    .orderBy(desc(testimonialSubmissions.id))
    .limit(LIMITS.testimonialStored + 1);
  return rows.filter((row) => foldedName(row.author) === wanted);
}

const pageOf = <Row>(rows: readonly Row[], page: number) => ({
  list: rows.slice(page * VISITOR_LIST_CAP, (page + 1) * VISITOR_LIST_CAP),
  over: rows.length > (page + 1) * VISITOR_LIST_CAP,
});

export async function findVisitorData(
  scope: SiteScope,
  siteId: string,
  rawLookup: unknown,
  rawPage: unknown = 0,
) {
  const site = siteIdSchema.parse(siteId);
  const lookup = visitorLookupSchema.parse(rawLookup);
  const page = visitorPageSchema.parse(rawPage);
  const until = (page + 1) * VISITOR_LIST_CAP + 1;
  const { db } = scope;
  const guests = guestMatch(lookup);
  const candidates = messageCandidates(lookup);

  const contacts =
    lookup.email === undefined
      ? []
      : await db
          .select({
            id: mailingContacts.id,
            email: mailingContacts.email,
            consentText: mailingContacts.consentText,
            consentVersion: mailingContacts.consentVersion,
            consentedAt: mailingContacts.consentedAt,
          })
          .from(mailingContacts)
          .where(and(eq(mailingContacts.siteId, site), eq(mailingContacts.email, lookup.email)))
          .limit(1);

  const reservations =
    guests === undefined
      ? []
      : (
          await db
            .select({
              id: bookings.id,
              serviceName: bookings.serviceName,
              startAt: bookings.startAt,
              status: bookings.status,
              name: bookings.name,
              phone: bookings.phone,
              email: bookings.email,
              createdAt: bookings.createdAt,
            })
            .from(bookings)
            .where(and(eq(bookings.siteId, site), guests))
            .orderBy(desc(bookings.startAt), asc(bookings.id))
            .limit(until)
        ).filter(
          (row) =>
            (lookup.email !== undefined && row.email.toLowerCase() === lookup.email) ||
            (lookup.phone !== undefined &&
              row.phone !== '' &&
              samePhone(phoneDigits(row.phone), lookup.phone)),
        );

  const inbox =
    candidates === undefined
      ? []
      : await db
          .select(MESSAGE_COLUMNS)
          .from(formMessages)
          .where(and(eq(formMessages.siteId, site), candidates))
          .orderBy(desc(formMessages.id))
          .limit(LIMITS.contactInbox);
  const ownMessages = inbox.flatMap(({ answers, ...rest }) => {
    const mine = visitorAnswers(answers, lookup);
    return mine ? [{ ...rest, answers: mine }] : [];
  });

  const people = await findSubscribers(scope, site, lookup, until);
  const praise = await findTestimonials(scope, site, lookup);

  const messages = pageOf(ownMessages, page);
  const reserved = pageOf(reservations, page);
  const testimonials = pageOf(praise, page);
  const plans = pageOf(people.rows, page);

  return {
    mailing: contacts,
    bookings: reserved.list,
    messages: messages.list,
    testimonials: testimonials.list,
    subscribers: plans.list,
    more: messages.over || reserved.over || testimonials.over || plans.over,
    scanLimited: people.scanLimited,
  };
}

export type VisitorData = Awaited<ReturnType<typeof findVisitorData>>;

const inList = (ids: readonly string[]) =>
  sql.join(
    ids.map((id) => sql`${id}`),
    sql`, `,
  );

interface Removal {
  kind: VisitorKind;
  query: SQL;
  counted: boolean;
}

const picked = (rows: readonly { id: string }[], kind: VisitorKind, picks: ReadonlySet<string>) =>
  chunks(rows.filter((row) => picks.has(`${kind}:${row.id}`)).map((row) => row.id));

function removalsOf(site: string, data: VisitorData, picks: ReadonlySet<string>) {
  const erasable = data.subscribers.filter(
    (person) => person.status === ERASABLE_SUBSCRIBER_STATUS,
  );
  const refused = data.subscribers.filter(
    (person) =>
      picks.has(`subscribers:${person.id}`) && person.status !== ERASABLE_SUBSCRIBER_STATUS,
  ).length;
  const removals: Removal[] = [
    ...picked(data.mailing, 'mailing', picks).map((ids) => ({
      kind: 'mailing' as const,
      counted: true,
      query: sql`delete from mailing_contacts where site_id = ${site} and id in (${inList(ids)})`,
    })),
    ...picked(data.bookings, 'bookings', picks).flatMap((ids) => [
      {
        kind: 'bookings' as const,
        counted: false,
        query: sql`delete from booking_slots where site_id = ${site} and booking_id in (${inList(ids)})`,
      },
      {
        kind: 'bookings' as const,
        counted: true,
        query: sql`delete from bookings where site_id = ${site} and id in (${inList(ids)})`,
      },
    ]),
    ...picked(data.messages, 'messages', picks).map((ids) => ({
      kind: 'messages' as const,
      counted: true,
      query: sql`delete from form_messages where site_id = ${site} and id in (${inList(ids)})`,
    })),
    ...picked(data.testimonials, 'testimonials', picks).map((ids) => ({
      kind: 'testimonials' as const,
      counted: true,
      query: sql`delete from testimonial_submissions where site_id = ${site} and id in (${inList(ids)})`,
    })),
    ...picked(erasable, 'subscribers', picks).flatMap((ids) => [
      {
        kind: 'subscribers' as const,
        counted: false,
        query: sql`delete from charges where site_id = ${site} and subscriber_id in (${inList(ids)})`,
      },
      {
        kind: 'subscribers' as const,
        counted: true,
        query: sql`delete from subscribers where site_id = ${site} and status = ${ERASABLE_SUBSCRIBER_STATUS} and id in (${inList(ids)})`,
      },
    ]),
  ];
  return { removals, refused };
}

export async function deleteVisitorData(
  scope: SiteScope,
  siteId: string,
  rawLookup: unknown,
  rawPage: unknown,
  rawPicks: unknown,
) {
  const site = siteIdSchema.parse(siteId);
  const picks = new Set(
    z
      .array(visitorPickSchema)
      .max(VISITOR_KINDS.length * VISITOR_LIST_CAP)
      .parse(rawPicks)
      .map(({ kind, id }) => `${kind}:${id}`),
  );
  const data = await findVisitorData(scope, site, rawLookup, rawPage);
  const { removals, refused } = removalsOf(site, data, picks);
  const removed = { mailing: 0, bookings: 0, messages: 0, testimonials: 0, subscribers: 0 };
  if (removals.length > 0) {
    const results = await batch(
      scope,
      removals.map((removal) => removal.query),
    );
    removals.forEach((removal, index) => {
      if (removal.counted) removed[removal.kind] += results[index]?.meta.changes ?? 0;
    });
  }
  return { removed, refused, more: data.more };
}

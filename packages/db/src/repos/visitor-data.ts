import { LIMITS, newsletterEmailSchema, phoneDigits } from '@marea/schema';
import { and, desc, eq, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { batch, type SiteScope } from '../context.ts';
import { siteIdSchema } from '../ids.ts';
import { withoutPhoneSeparators } from '../phone-sql.ts';
import {
  bookings,
  formMessages,
  mailingContacts,
  testimonialSubmissions,
} from '../schema/index.ts';
import { MESSAGE_COLUMNS } from './form-messages.ts';

export const VISITOR_LIST_CAP = 100;

const IDS_PER_STATEMENT = 50;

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
    name: optionalField(
      z
        .string()
        .trim()
        .min(1)
        .max(LIMITS.bookingName)
        .transform((value) => value.toLowerCase()),
    ),
  })
  .refine(
    ({ email, phone, name }) => email !== undefined || phone !== undefined || name !== undefined,
  );

export type VisitorLookup = z.output<typeof visitorLookupSchema>;

const answersSchema = z.record(z.string(), z.string());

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
      (phone !== undefined && PHONE_SHAPE.test(value.trim()) && phoneDigits(value) === phone),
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
    tests.push(sql`instr(${withoutPhoneSeparators('answers')}, ${phone}) > 0`);
  }
  return anyOf(tests);
}

function guestMatch({ email, phone }: VisitorLookup): SQL | undefined {
  const tests: SQL[] = [];
  if (email !== undefined) tests.push(sql`(email <> '' and lower(email) = ${email})`);
  if (phone !== undefined) {
    tests.push(sql`(phone <> '' and ${withoutPhoneSeparators('phone')} = ${phone})`);
  }
  return anyOf(tests);
}

const capped = <Row>(rows: readonly Row[]) => ({
  list: rows.slice(0, VISITOR_LIST_CAP),
  over: rows.length > VISITOR_LIST_CAP,
});

export async function findVisitorData(scope: SiteScope, siteId: string, rawLookup: unknown) {
  const site = siteIdSchema.parse(siteId);
  const lookup = visitorLookupSchema.parse(rawLookup);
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
      : await db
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
          .orderBy(desc(bookings.startAt))
          .limit(VISITOR_LIST_CAP + 1);

  const inbox =
    candidates === undefined
      ? []
      : await db
          .select(MESSAGE_COLUMNS)
          .from(formMessages)
          .where(and(eq(formMessages.siteId, site), candidates))
          .orderBy(desc(formMessages.id))
          .limit(LIMITS.contactInbox);

  const praise =
    lookup.name === undefined
      ? []
      : await db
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
          .where(
            and(
              eq(testimonialSubmissions.siteId, site),
              sql`lower(${testimonialSubmissions.author}) = ${lookup.name}`,
            ),
          )
          .orderBy(desc(testimonialSubmissions.id))
          .limit(VISITOR_LIST_CAP + 1);

  const ownMessages = inbox.flatMap(({ answers, ...rest }) => {
    const mine = visitorAnswers(answers, lookup);
    return mine ? [{ ...rest, answers: mine }] : [];
  });
  const messages = capped(ownMessages);
  const reserved = capped(reservations);
  const testimonials = capped(praise);

  return {
    mailing: contacts,
    bookings: reserved.list,
    messages: messages.list,
    testimonials: testimonials.list,
    more: messages.over || reserved.over || testimonials.over,
  };
}

export type VisitorData = Awaited<ReturnType<typeof findVisitorData>>;

const chunks = (ids: readonly string[]): string[][] =>
  Array.from({ length: Math.ceil(ids.length / IDS_PER_STATEMENT) }, (_unused, index) =>
    ids.slice(index * IDS_PER_STATEMENT, (index + 1) * IDS_PER_STATEMENT),
  );

const inList = (ids: readonly string[]) =>
  sql.join(
    ids.map((id) => sql`${id}`),
    sql`, `,
  );

interface Removal {
  kind: 'mailing' | 'bookings' | 'messages' | 'testimonials';
  query: SQL;
  counted: boolean;
}

function removalsOf(site: string, data: VisitorData): Removal[] {
  const of = (rows: readonly { id: string }[]) => chunks(rows.map((row) => row.id));
  return [
    ...of(data.mailing).map((ids) => ({
      kind: 'mailing' as const,
      counted: true,
      query: sql`delete from mailing_contacts where site_id = ${site} and id in (${inList(ids)})`,
    })),
    ...of(data.bookings).flatMap((ids) => [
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
    ...of(data.messages).map((ids) => ({
      kind: 'messages' as const,
      counted: true,
      query: sql`delete from form_messages where site_id = ${site} and id in (${inList(ids)})`,
    })),
    ...of(data.testimonials).map((ids) => ({
      kind: 'testimonials' as const,
      counted: true,
      query: sql`delete from testimonial_submissions where site_id = ${site} and id in (${inList(ids)})`,
    })),
  ];
}

export async function deleteVisitorData(scope: SiteScope, siteId: string, rawLookup: unknown) {
  const site = siteIdSchema.parse(siteId);
  const data = await findVisitorData(scope, site, rawLookup);
  const removals = removalsOf(site, data);
  const removed = { mailing: 0, bookings: 0, messages: 0, testimonials: 0 };
  if (removals.length > 0) {
    const results = await batch(
      scope,
      removals.map((removal) => removal.query),
    );
    removals.forEach((removal, index) => {
      if (removal.counted) removed[removal.kind] += results[index]?.meta.changes ?? 0;
    });
  }
  return { removed, more: data.more };
}

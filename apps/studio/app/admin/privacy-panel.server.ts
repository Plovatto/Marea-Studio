import {
  consumeDailyLimit,
  deleteVisitorData,
  ERASABLE_SUBSCRIBER_STATUS,
  findVisitorData,
  VISITOR_KINDS,
  VISITOR_LIST_CAP,
  visitorLookupSchema,
  visitorPageSchema,
  type VisitorData,
  type VisitorKind,
} from '@marea/db';
import type { ErrorCode } from '@marea/i18n';
import { LIMITS } from '@marea/schema';
import { z } from 'zod';
import { appEnv } from '../auth/services.server.ts';
import { readFormDataUpTo } from '../lib/read-form.ts';
import { openPanel, scopeOf } from './panel.server.ts';

export const VISITOR_REQUESTS_PER_DAY = 30;

const EXCERPT = 90;

const fieldsSchema = z.strictObject({
  email: z.string().max(LIMITS.newsletterEmailInput).optional(),
  phone: z.string().max(LIMITS.bookingPhoneInput).optional(),
  name: z
    .string()
    .max(LIMITS.bookingName * 2)
    .optional(),
  page: z.string().max(3).optional(),
});

const eraseSchema = fieldsSchema.extend({
  confirm: z.literal('yes'),
  pick: z
    .array(z.string().max(80))
    .min(1)
    .max(VISITOR_KINDS.length * VISITOR_LIST_CAP),
});

const failure = (error: ErrorCode) => ({ ok: false, error }) as const;

export async function privacyForm(request: Request) {
  const form = await readFormDataUpTo(request, LIMITS.privacyFormBytes);
  if (!form) return undefined;
  const picks = form.getAll('pick');
  const fields = Object.fromEntries([...form.entries()].filter(([name]) => name !== 'pick'));
  return picks.length > 0 ? { ...fields, pick: picks } : fields;
}

async function openOwner(userId: string, rawSiteId: string | undefined) {
  const { panel } = await openPanel(userId, rawSiteId);
  if (panel.role !== 'owner') throw new Response(null, { status: 404 });
  return panel;
}

const spend = (siteId: string) =>
  consumeDailyLimit(appEnv().DB, {
    key: `visitor-data:${siteId}`,
    max: VISITOR_REQUESTS_PER_DAY,
    now: Date.now(),
  });

const count = z.coerce.number().int().min(0).max(100_000).catch(0);

export async function panelPrivacy(
  userId: string,
  rawSiteId: string | undefined,
  query: URLSearchParams,
) {
  const panel = await openOwner(userId, rawSiteId);
  return {
    ...panel,
    cap: VISITOR_LIST_CAP,
    retention: {
      messages: LIMITS.contactRetentionDays,
      bookings: LIMITS.bookingRetentionDays,
      statistics: LIMITS.statisticsRetentionDays,
    },
    result: query.has('feito')
      ? {
          deleted: count.parse(query.get('apagados')),
          kept: count.parse(query.get('mantidos')),
          testimonials: count.parse(query.get('depoimentos')),
          subscribers: count.parse(query.get('assinantes')),
          more: query.get('mais') === '1',
        }
      : null,
  };
}

async function openLookup(userId: string, rawSiteId: string | undefined, input: unknown) {
  const panel = await openOwner(userId, rawSiteId);
  const fields = fieldsSchema.safeParse(input);
  if (!fields.success) return failure('request.invalid');
  const { page, ...lookup } = fields.data;
  const parsed = visitorLookupSchema.safeParse(lookup);
  const pageNumber = visitorPageSchema.safeParse(page ?? 0);
  if (!parsed.success || !pageNumber.success) return failure('request.invalid');
  if (!(await spend(panel.siteId))) return failure('request.rate_limited');
  return { siteId: panel.siteId, lookup, page: pageNumber.data };
}

const excerpt = (text: string) =>
  text.length > EXCERPT ? `${text.slice(0, EXCERPT).trimEnd()}…` : text;

export interface VisitorRow {
  kind: VisitorKind;
  id: string;
  title: string;
  detail: string;
  at: number;
  protected: boolean;
  copied: boolean;
}

function rowsOf(data: VisitorData): VisitorRow[] {
  return [
    ...data.subscribers.map((person) => ({
      kind: 'subscribers' as const,
      id: person.id,
      title: person.name,
      detail: person.email,
      at: person.createdAt,
      protected: person.status !== ERASABLE_SUBSCRIBER_STATUS,
      copied: false,
    })),
    ...data.mailing.map((contact) => ({
      kind: 'mailing' as const,
      id: contact.id,
      title: contact.email,
      detail: excerpt(contact.consentText),
      at: contact.consentedAt,
      protected: false,
      copied: false,
    })),
    ...data.bookings.map((booking) => ({
      kind: 'bookings' as const,
      id: booking.id,
      title: booking.name,
      detail: excerpt(booking.serviceName),
      at: booking.startAt,
      protected: false,
      copied: false,
    })),
    ...data.messages.map((message) => ({
      kind: 'messages' as const,
      id: message.id,
      title: excerpt(Object.values(message.answers).find((value) => value !== '') ?? ''),
      detail: excerpt(Object.values(message.answers).join(' · ')),
      at: message.createdAt,
      protected: false,
      copied: false,
    })),
    ...data.testimonials.map((entry) => ({
      kind: 'testimonials' as const,
      id: entry.id,
      title: entry.author,
      detail: excerpt(entry.text),
      at: entry.createdAt,
      protected: false,
      copied: entry.status === 'approved',
    })),
  ];
}

export async function findVisitor(userId: string, rawSiteId: string | undefined, input: unknown) {
  const opened = await openLookup(userId, rawSiteId, input);
  if ('error' in opened) return opened;
  const data = await findVisitorData(scopeOf(), opened.siteId, opened.lookup, opened.page);
  return {
    ok: true,
    lookup: {
      email: opened.lookup.email ?? '',
      phone: opened.lookup.phone ?? '',
      name: opened.lookup.name ?? '',
      page: opened.page,
    },
    rows: rowsOf(data),
    more: data.more,
    scanLimited: data.scanLimited,
  } as const;
}

export async function exportVisitor(userId: string, rawSiteId: string | undefined, input: unknown) {
  const opened = await openLookup(userId, rawSiteId, input);
  if ('error' in opened) return opened;
  const data = await findVisitorData(scopeOf(), opened.siteId, opened.lookup, opened.page);
  const body = JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      lookup: opened.lookup,
      page: opened.page + 1,
      ...data,
    },
    null,
    2,
  );
  return new Response(body, {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': `attachment; filename="visitor-data-${String(opened.page + 1)}.json"`,
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

function picksOf(raw: readonly string[]) {
  const picks = raw.map((entry) => {
    const at = entry.indexOf(':');
    return { kind: entry.slice(0, at), id: entry.slice(at + 1) };
  });
  return picks.every(({ kind }) => VISITOR_KINDS.some((known) => known === kind)) ? picks : [];
}

export async function eraseVisitor(userId: string, rawSiteId: string | undefined, input: unknown) {
  const parsed = eraseSchema.safeParse(input);
  const picks = parsed.success ? picksOf(parsed.data.pick) : [];
  if (!parsed.success || picks.length === 0) {
    await openOwner(userId, rawSiteId);
    return failure('request.invalid');
  }
  const { email, phone, name, page } = parsed.data;
  const opened = await openLookup(userId, rawSiteId, { email, phone, name, page });
  if ('error' in opened) return opened;
  const done = await deleteVisitorData(scopeOf(), opened.siteId, opened.lookup, opened.page, picks);
  return {
    ok: true,
    deleted: Object.values(done.removed).reduce((sum, amount) => sum + amount, 0),
    kept: done.refused,
    testimonials: done.removed.testimonials,
    subscribers: done.removed.subscribers,
    more: done.more,
  } as const;
}

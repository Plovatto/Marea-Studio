import {
  consumeDailyLimit,
  deleteVisitorData,
  findVisitorData,
  VISITOR_LIST_CAP,
  visitorLookupSchema,
} from '@marea/db';
import type { ErrorCode } from '@marea/i18n';
import { LIMITS } from '@marea/schema';
import { z } from 'zod';
import { appEnv } from '../auth/services.server.ts';
import { openPanel, scopeOf } from './panel.server.ts';

export const VISITOR_REQUESTS_PER_DAY = 30;

const fieldsSchema = z.strictObject({
  email: z.string().max(LIMITS.newsletterEmailInput).optional(),
  phone: z.string().max(LIMITS.bookingPhoneInput).optional(),
  name: z
    .string()
    .max(LIMITS.bookingName * 2)
    .optional(),
});

const failure = (error: ErrorCode) => ({ ok: false, error }) as const;

async function openOwner(userId: string, rawSiteId: string | undefined) {
  const { panel } = await openPanel(userId, rawSiteId);
  if (panel.role !== 'owner') throw new Response(null, { status: 404 });
  return panel;
}

function lookupOf(input: unknown) {
  const fields = fieldsSchema.safeParse(input);
  return fields.success && visitorLookupSchema.safeParse(fields.data).success
    ? fields.data
    : undefined;
}

const spend = (siteId: string) =>
  consumeDailyLimit(appEnv().DB, {
    key: `visitor-data:${siteId}`,
    max: VISITOR_REQUESTS_PER_DAY,
    now: Date.now(),
  });

export async function panelPrivacy(userId: string, rawSiteId: string | undefined) {
  const panel = await openOwner(userId, rawSiteId);
  return {
    ...panel,
    cap: VISITOR_LIST_CAP,
    retention: {
      messages: LIMITS.contactRetentionDays,
      bookings: LIMITS.bookingRetentionDays,
      statistics: LIMITS.statisticsRetentionDays,
    },
  };
}

async function openLookup(userId: string, rawSiteId: string | undefined, input: unknown) {
  const panel = await openOwner(userId, rawSiteId);
  const asked = lookupOf(input);
  if (!asked) return failure('request.invalid');
  if (!(await spend(panel.siteId))) return failure('request.rate_limited');
  return { siteId: panel.siteId, fields: asked };
}

export async function findVisitor(userId: string, rawSiteId: string | undefined, input: unknown) {
  const opened = await openLookup(userId, rawSiteId, input);
  if ('error' in opened) return opened;
  const data = await findVisitorData(scopeOf(), opened.siteId, opened.fields);
  return {
    ok: true,
    lookup: {
      email: opened.fields.email ?? '',
      phone: opened.fields.phone ?? '',
      name: opened.fields.name ?? '',
    },
    counts: {
      mailing: data.mailing.length,
      bookings: data.bookings.length,
      messages: data.messages.length,
      testimonials: data.testimonials.length,
    },
    more: data.more,
  } as const;
}

export async function exportVisitor(userId: string, rawSiteId: string | undefined, input: unknown) {
  const opened = await openLookup(userId, rawSiteId, input);
  if ('error' in opened) return opened;
  const data = await findVisitorData(scopeOf(), opened.siteId, opened.fields);
  const body = JSON.stringify(
    { exportedAt: new Date().toISOString(), lookup: opened.fields, ...data },
    null,
    2,
  );
  return new Response(body, {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': 'attachment; filename="visitor-data.json"',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

export async function eraseVisitor(userId: string, rawSiteId: string | undefined, input: unknown) {
  const { confirm, ...rest } = z.looseObject({ confirm: z.unknown().optional() }).parse(input);
  if (confirm !== 'yes') {
    await openOwner(userId, rawSiteId);
    return failure('request.invalid');
  }
  const opened = await openLookup(userId, rawSiteId, rest);
  if ('error' in opened) return opened;
  await deleteVisitorData(scopeOf(), opened.siteId, opened.fields);
  return { ok: true } as const;
}

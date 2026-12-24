import {
  LIMITS,
  testimonialFieldsSchema,
  testimonialRequestSchema,
  type TestimonialStatus,
} from '@marea/schema';
import { and, count, desc, eq, inArray, lt, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { SiteScope } from '../context.ts';
import { siteIdSchema, uuidv7 } from '../ids.ts';
import { testimonialSubmissions } from '../schema/index.ts';
import { insertOnce, type InsertOutcome } from './insert-outcome.ts';
import { pageOf, pageQuery } from './paging.ts';

const newSubmissionSchema = testimonialFieldsSchema.extend({
  requestId: testimonialRequestSchema.shape.requestId,
  showName: z.boolean(),
  lang: testimonialRequestSchema.shape.lang,
  consentVersion: z.string().regex(/^[0-9a-f]{16}$/),
  consentText: z.string().min(1).max(LIMITS.newsletterConsent),
});

export async function storeTestimonial(
  scope: SiteScope,
  siteId: string,
  input: z.input<typeof newSubmissionSchema>,
): Promise<InsertOutcome> {
  const site = siteIdSchema.parse(siteId);
  const entry = newSubmissionSchema.parse(input);
  const now = scope.now();
  const sameRequest = sql`exists (select 1 from testimonial_submissions where site_id = ${site} and request_id = ${entry.requestId})`;
  const waiting = sql`(select count(*) from testimonial_submissions where site_id = ${site} and status = 'pending') < ${LIMITS.testimonialPending}`;
  const room = sql`(select count(*) from testimonial_submissions where site_id = ${site}) < ${LIMITS.testimonialStored}`;
  const insert = sql`insert into testimonial_submissions
      (id, site_id, request_id, status, author, role, text, show_name, lang, consent_version, consent_text, created_at, updated_at)
    select ${uuidv7(now)}, ${site}, ${entry.requestId}, 'pending', ${entry.author}, ${entry.role}, ${entry.text}, ${entry.showName ? 1 : 0}, ${entry.lang}, ${entry.consentVersion}, ${entry.consentText}, ${now}, ${now}
    where not (${sameRequest}) and ${waiting} and ${room}`;
  const present = sql`select 1 as present where ${sameRequest}`;
  return insertOnce(scope, insert, present);
}

const SETTABLE_FROM = {
  approved: ['pending'],
  refused: ['pending', 'approved'],
} as const satisfies Record<'approved' | 'refused', readonly TestimonialStatus[]>;

const targetSchema = z.enum(['approved', 'refused']);

const inSite = (siteId: string) => eq(testimonialSubmissions.siteId, siteIdSchema.parse(siteId));

const one = (siteId: string, submissionId: string) =>
  and(inSite(siteId), eq(testimonialSubmissions.id, siteIdSchema.parse(submissionId)));

const publicColumns = {
  id: testimonialSubmissions.id,
  status: testimonialSubmissions.status,
  author: testimonialSubmissions.author,
  role: testimonialSubmissions.role,
  text: testimonialSubmissions.text,
  showName: testimonialSubmissions.showName,
  createdAt: testimonialSubmissions.createdAt,
};

const readable = <Row extends { showName: number }>({
  showName,
  ...rest
}: Row): Omit<Row, 'showName'> & { showName: boolean } => ({ ...rest, showName: showName === 1 });

export async function listTestimonials(
  scope: SiteScope,
  siteId: string,
  input: z.input<typeof pageQuery>,
) {
  const { before, size } = pageQuery.parse(input);
  const rows = await scope.db
    .select(publicColumns)
    .from(testimonialSubmissions)
    .where(and(inSite(siteId), before ? lt(testimonialSubmissions.id, before) : undefined))
    .orderBy(desc(testimonialSubmissions.id))
    .limit(size + 1);
  const { page, next } = pageOf(rows, size);
  return { testimonials: page.map(readable), next };
}

export async function listApprovedTestimonials(scope: SiteScope, siteId: string) {
  const rows = await scope.db
    .select(publicColumns)
    .from(testimonialSubmissions)
    .where(and(inSite(siteId), eq(testimonialSubmissions.status, 'approved')))
    .orderBy(desc(testimonialSubmissions.id))
    .limit(LIMITS.testimonialApprovedList);
  return rows.map(readable);
}

export async function countTestimonials(scope: SiteScope, siteId: string) {
  const rows = await scope.db
    .select({ status: testimonialSubmissions.status, total: count() })
    .from(testimonialSubmissions)
    .where(inSite(siteId))
    .groupBy(testimonialSubmissions.status);
  const of = (status: TestimonialStatus) => rows.find((row) => row.status === status)?.total ?? 0;
  return { pending: of('pending'), approved: of('approved'), refused: of('refused') };
}

export async function hasTestimonials(scope: SiteScope, siteId: string) {
  const row = await scope.db
    .select({ id: testimonialSubmissions.id })
    .from(testimonialSubmissions)
    .where(inSite(siteId))
    .limit(1)
    .get();
  return row !== undefined;
}

export async function setTestimonialStatus(
  scope: SiteScope,
  siteId: string,
  submissionId: string,
  status: z.input<typeof targetSchema>,
): Promise<'changed' | 'unchanged' | 'missing'> {
  const target = targetSchema.parse(status);
  const changed = await scope.db
    .update(testimonialSubmissions)
    .set({ status: target, updatedAt: scope.now() })
    .where(
      and(one(siteId, submissionId), inArray(testimonialSubmissions.status, SETTABLE_FROM[target])),
    )
    .run();
  if (changed.meta.changes > 0) return 'changed';
  const present = await scope.db
    .select({ id: testimonialSubmissions.id })
    .from(testimonialSubmissions)
    .where(one(siteId, submissionId))
    .get();
  return present ? 'unchanged' : 'missing';
}

export async function deleteTestimonial(scope: SiteScope, siteId: string, submissionId: string) {
  const result = await scope.db
    .delete(testimonialSubmissions)
    .where(one(siteId, submissionId))
    .run();
  return result.meta.changes > 0;
}

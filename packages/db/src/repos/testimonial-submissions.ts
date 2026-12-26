import {
  LIMITS,
  TESTIMONIAL_MOVES,
  testimonialFieldsSchema,
  testimonialRequestSchema,
  type TestimonialStatus,
} from '@marea/schema';
import { and, desc, eq, inArray, lt, notInArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { SiteScope } from '../context.ts';
import { siteIdSchema, uuidv7 } from '../ids.ts';
import { testimonialSubmissions } from '../schema/index.ts';
import { countUpTo } from './count-up-to.ts';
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

const fromOf = (target: 'approved' | 'refused', confirmed: boolean) =>
  TESTIMONIAL_MOVES.filter((move) => move.endsWith(`>${target}`))
    .map((move): string => move.split('>')[0] ?? '')
    .filter((from) => confirmed || from === 'pending');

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

const ITEM_ID_FROM = 13;

export async function listApprovedTestimonials(
  scope: SiteScope,
  siteId: string,
  alreadyAdded: readonly string[] = [],
) {
  const copied =
    alreadyAdded.length === 0
      ? undefined
      : notInArray(sql`substr(replace(${testimonialSubmissions.id}, '-', ''), ${ITEM_ID_FROM})`, [
          ...alreadyAdded,
        ]);
  const rows = await scope.db
    .select(publicColumns)
    .from(testimonialSubmissions)
    .where(and(inSite(siteId), eq(testimonialSubmissions.status, 'approved'), copied))
    .orderBy(desc(testimonialSubmissions.id))
    .limit(LIMITS.testimonialApprovedList + 1);
  return {
    testimonials: rows.slice(0, LIMITS.testimonialApprovedList).map(readable),
    more: rows.length > LIMITS.testimonialApprovedList,
  };
}

export async function countTestimonials(scope: SiteScope, siteId: string, cap?: number) {
  const of = (status: TestimonialStatus) =>
    countUpTo(
      scope,
      testimonialSubmissions,
      and(inSite(siteId), eq(testimonialSubmissions.status, status)),
      cap,
    );
  const [pending, approved, refused] = await Promise.all([
    of('pending'),
    of('approved'),
    of('refused'),
  ]);
  return { pending, approved, refused };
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
  confirmed = false,
): Promise<'changed' | 'unchanged' | 'conflict' | 'missing'> {
  const target = targetSchema.parse(status);
  const changed = await scope.db
    .update(testimonialSubmissions)
    .set({ status: target, updatedAt: scope.now() })
    .where(
      and(
        one(siteId, submissionId),
        inArray(testimonialSubmissions.status, fromOf(target, confirmed)),
      ),
    )
    .run();
  if (changed.meta.changes > 0) return 'changed';
  const present = await scope.db
    .select({ status: testimonialSubmissions.status })
    .from(testimonialSubmissions)
    .where(one(siteId, submissionId))
    .get();
  if (!present) return 'missing';
  return present.status === target ? 'unchanged' : 'conflict';
}

export async function deleteTestimonial(
  scope: SiteScope,
  siteId: string,
  submissionId: string,
  confirmed = false,
): Promise<'deleted' | 'conflict' | 'missing'> {
  const result = await scope.db
    .delete(testimonialSubmissions)
    .where(
      and(
        one(siteId, submissionId),
        confirmed ? undefined : eq(testimonialSubmissions.status, 'pending'),
      ),
    )
    .run();
  if (result.meta.changes > 0) return 'deleted';
  const present = await scope.db
    .select({ id: testimonialSubmissions.id })
    .from(testimonialSubmissions)
    .where(one(siteId, submissionId))
    .get();
  return present ? 'conflict' : 'missing';
}

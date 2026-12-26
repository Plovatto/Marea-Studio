import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { batch, type SiteScope } from '../context.ts';
import { siteIdSchema } from '../ids.ts';

const TABLES = {
  contact: 'form_messages',
  newsletter: 'mailing_contacts',
  testimonial: 'testimonial_submissions',
  booking: 'bookings',
} as const;

export type VisitorForm = keyof typeof TABLES;

const visitorRequestIdSchema = z.string().min(16).max(64);

export async function visitorRequestSeen(
  scope: SiteScope,
  form: VisitorForm,
  siteId: string,
  requestId: string,
): Promise<boolean> {
  const site = siteIdSchema.parse(siteId);
  const id = visitorRequestIdSchema.parse(requestId);
  const [found] = await batch(scope, [
    sql`select 1 as present from ${sql.raw(TABLES[form])} where site_id = ${site} and request_id = ${id}`,
  ]);
  return (found?.results.length ?? 0) > 0;
}

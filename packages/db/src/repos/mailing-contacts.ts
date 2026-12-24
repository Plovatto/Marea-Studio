import { LIMITS, newsletterEmailSchema } from '@marea/schema';
import { and, asc, count, desc, eq, lt, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { SiteScope } from '../context.ts';
import { siteIdSchema, uuidv7 } from '../ids.ts';
import { mailingContacts } from '../schema/index.ts';
import { insertOnce, type InsertOutcome } from './insert-outcome.ts';
import { pageOf, pageQuery } from './paging.ts';

const newContactSchema = z.strictObject({
  requestId: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/),
  email: newsletterEmailSchema,
  consentText: z.string().min(1).max(LIMITS.newsletterConsent),
  consentVersion: z.string().regex(/^[0-9a-f]{16}$/),
});

export async function storeMailingContact(
  scope: SiteScope,
  siteId: string,
  input: z.input<typeof newContactSchema>,
): Promise<InsertOutcome> {
  const site = siteIdSchema.parse(siteId);
  const contact = newContactSchema.parse(input);
  const { requestId, email, consentText, consentVersion } = contact;
  const now = scope.now();
  const sameEmail = sql`exists (select 1 from mailing_contacts where site_id = ${site} and email = ${email})`;
  const sameRequest = sql`exists (select 1 from mailing_contacts where site_id = ${site} and request_id = ${requestId})`;
  const room = sql`(select count(*) from mailing_contacts where site_id = ${site}) < ${LIMITS.newsletterContacts}`;
  const taken = sql`${sameEmail} or ${sameRequest}`;
  const insert = sql`insert into mailing_contacts
      (id, site_id, request_id, email, consent_text, consent_version, consented_at)
    select ${uuidv7(now)}, ${site}, ${requestId}, ${email}, ${consentText}, ${consentVersion}, ${now}
    where not (${taken}) and ${room}`;
  const present = sql`select 1 as present where ${sameRequest} or (${sameEmail} and ${room})`;
  return insertOnce(scope, insert, present);
}

const inSite = (siteId: string) => eq(mailingContacts.siteId, siteIdSchema.parse(siteId));

export async function listMailingContacts(
  scope: SiteScope,
  siteId: string,
  input: z.input<typeof pageQuery>,
) {
  const { before, size } = pageQuery.parse(input);
  const rows = await scope.db
    .select({
      id: mailingContacts.id,
      email: mailingContacts.email,
      consentedAt: mailingContacts.consentedAt,
    })
    .from(mailingContacts)
    .where(and(inSite(siteId), before ? lt(mailingContacts.id, before) : undefined))
    .orderBy(desc(mailingContacts.id))
    .limit(size + 1);
  const { page, next } = pageOf(rows, size);
  return { contacts: page, next };
}

export const listAllMailingContacts = (scope: SiteScope, siteId: string) =>
  scope.db
    .select({
      email: mailingContacts.email,
      consentedAt: mailingContacts.consentedAt,
      consentVersion: mailingContacts.consentVersion,
      consentText: mailingContacts.consentText,
    })
    .from(mailingContacts)
    .where(inSite(siteId))
    .orderBy(asc(mailingContacts.id))
    .limit(LIMITS.newsletterContacts);

export async function countMailingContacts(scope: SiteScope, siteId: string) {
  const row = await scope.db
    .select({ total: count() })
    .from(mailingContacts)
    .where(inSite(siteId))
    .get();
  return row?.total ?? 0;
}

export async function hasMailingContacts(scope: SiteScope, siteId: string) {
  const row = await scope.db
    .select({ id: mailingContacts.id })
    .from(mailingContacts)
    .where(inSite(siteId))
    .limit(1)
    .get();
  return row !== undefined;
}

export async function deleteMailingContact(scope: SiteScope, siteId: string, contactId: string) {
  const result = await scope.db
    .delete(mailingContacts)
    .where(and(inSite(siteId), eq(mailingContacts.id, siteIdSchema.parse(contactId))))
    .run();
  return result.meta.changes > 0;
}

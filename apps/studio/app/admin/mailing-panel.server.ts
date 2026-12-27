import { mailingAction, mailingCsv, messageIdSchema } from '@marea/apps-kit';
import {
  countMailingContacts,
  deleteMailingContact,
  isSiteSuspended,
  listAllMailingContacts,
  listMailingContacts,
} from '@marea/db';
import { LIMITS } from '@marea/schema';
import { appEnv } from '../auth/services.server.ts';
import { refused } from './module-action.server.ts';
import { moduleStaysOpen, openPanel, scopeOf } from './panel.server.ts';

export async function panelMailing(
  userId: string,
  rawSiteId: string | undefined,
  rawBefore: string | null,
) {
  const { panel } = await openPanel(userId, rawSiteId, 'mailing');
  const before = messageIdSchema.safeParse(rawBefore).data;
  const { contacts, next } = await listMailingContacts(scopeOf(), panel.siteId, {
    before,
    size: LIMITS.newsletterPageSize,
  });
  return {
    ...panel,
    contacts,
    next,
    paged: before !== undefined,
    total: await countMailingContacts(scopeOf(), panel.siteId),
    limit: LIMITS.newsletterContacts,
  };
}

export async function runMailingAction(
  userId: string,
  rawSiteId: string | undefined,
  input: unknown,
) {
  const { panel } = await openPanel(userId, rawSiteId, 'mailing');
  if (await isSiteSuspended(appEnv().DB, panel.siteId)) return refused('site.suspended');
  const parsed = mailingAction.safeParse(input);
  if (!parsed.success) return refused('request.invalid');
  if (!(await deleteMailingContact(scopeOf(), panel.siteId, parsed.data.contactId))) {
    throw new Response(null, { status: 404 });
  }
  return { ok: true, open: await moduleStaysOpen(userId, rawSiteId, 'mailing') } as const;
}

export async function downloadMailing(userId: string, rawSiteId: string | undefined) {
  const { panel } = await openPanel(userId, rawSiteId, 'mailing');
  const contacts = await listAllMailingContacts(scopeOf(), panel.siteId);
  return new Response(mailingCsv(contacts), {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': 'attachment; filename="mailing-list.csv"',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

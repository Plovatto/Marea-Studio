import { z } from 'zod';
import { messageIdSchema } from './contact.ts';
import { publishedHost } from './published-host.ts';

const consentOf = z.object({ content: z.object({ consent: z.string().min(1) }) });

const mainOf = z.object({ i18n: z.object({ main: z.string() }) });

export function publishedMainLanguage(published: unknown): string | undefined {
  const parsed = mainOf.safeParse(published);
  return parsed.success ? parsed.data.i18n.main : undefined;
}

export function publishedConsent(published: unknown): string | undefined {
  const section = consentOf.safeParse(publishedHost(published, 'mailing_list', 'newsletter', true));
  return section.success ? section.data.content.consent : undefined;
}

export const mailingAction = z.strictObject({
  action: z.literal('delete'),
  contactId: messageIdSchema,
  confirm: z.literal(true),
});

const FORMULA_STARTS = ['=', '+', '-', '@', '\t', '\r'] as const;

const QUOTED_CHARS = ['"', ',', ';', '\r', '\n'] as const;

const BYTE_ORDER_MARK = '\uFEFF';

const CSV_HEADER = ['email', 'consented_at', 'consent_version', 'consent_text'] as const;

export function csvCell(value: string): string {
  const safe = FORMULA_STARTS.some((start) => value.startsWith(start)) ? `'${value}` : value;
  return QUOTED_CHARS.some((char) => safe.includes(char))
    ? `"${safe.replaceAll('"', '""')}"`
    : safe;
}

interface ExportedContact {
  email: string;
  consentedAt: number;
  consentVersion: string;
  consentText: string;
}

export function mailingCsv(contacts: readonly ExportedContact[]): string {
  const rows = contacts.map((contact) =>
    [
      contact.email,
      new Date(contact.consentedAt).toISOString(),
      contact.consentVersion,
      contact.consentText,
    ]
      .map(csvCell)
      .join(','),
  );
  return `${BYTE_ORDER_MARK}${[CSV_HEADER.join(','), ...rows].join('\r\n')}\r\n`;
}

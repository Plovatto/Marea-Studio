import {
  contactMessageAction,
  contactMessageFields,
  messageIdSchema,
  publishedContactLabels,
} from '@marea/apps-kit';
import { deleteFormMessage, listFormMessages, setFormMessageStatus } from '@marea/db';
import type { ErrorCode } from '@marea/i18n';
import { LIMITS } from '@marea/schema';
import { openPanel, scopeOf } from './panel.server.ts';

const refused = (error: ErrorCode) => ({ ok: false, error }) as const;
const done = { ok: true } as const;

const notFound = () => new Response(null, { status: 404 });

export async function panelMessages(
  userId: string,
  rawSiteId: string | undefined,
  rawBefore: string | null,
) {
  const { panel, published } = await openPanel(userId, rawSiteId, 'contact');
  const labels = publishedContactLabels(published);
  const { messages, next } = await listFormMessages(scopeOf(), panel.siteId, {
    before: messageIdSchema.safeParse(rawBefore).data,
    size: LIMITS.contactPageSize,
  });
  return {
    ...panel,
    next,
    retentionDays: LIMITS.contactRetentionDays,
    messages: messages.map((message) => {
      const answers = contactMessageFields.safeParse(safeJson(message.answers)).data ?? {};
      return {
        id: message.id,
        status: message.status,
        createdAt: message.createdAt,
        entries: Object.entries(answers)
          .filter(([, value]) => value !== '')
          .map(([id, value]) => ({ id, label: labels[id] ?? null, value })),
      };
    }),
  };
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function runMessageAction(
  userId: string,
  rawSiteId: string | undefined,
  input: unknown,
) {
  const { panel } = await openPanel(userId, rawSiteId, 'contact');
  const parsed = contactMessageAction.safeParse(input);
  if (!parsed.success) return refused('request.invalid');
  const action = parsed.data;
  const scope = scopeOf();
  if (action.action === 'delete') {
    if (!(await deleteFormMessage(scope, panel.siteId, action.messageId))) throw notFound();
    return done;
  }
  const outcome = await setFormMessageStatus(scope, panel.siteId, action.messageId, action.status);
  if (outcome === 'missing') throw notFound();
  return done;
}

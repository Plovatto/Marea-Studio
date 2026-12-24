import {
  contactMessageAction,
  contactMessageFields,
  draftContactLabels,
  messageIdSchema,
  publishedContactLabels,
} from '@marea/apps-kit';
import {
  deleteFormMessage,
  listFormMessages,
  readDraftForPanel,
  setFormMessageStatus,
} from '@marea/db';
import type { ErrorCode } from '@marea/i18n';
import { LIMITS } from '@marea/schema';
import { openPanel, scopeOf } from './panel.server.ts';

const refused = (error: ErrorCode) => ({ ok: false, error }) as const;

const notFound = () => new Response(null, { status: 404 });

export async function panelMessages(
  userId: string,
  rawSiteId: string | undefined,
  rawBefore: string | null,
) {
  const { panel, published } = await openPanel(userId, rawSiteId, 'contact');
  const before = messageIdSchema.safeParse(rawBefore).data;
  const { messages, next } = await listFormMessages(scopeOf(), panel.siteId, {
    before,
    size: LIMITS.contactPageSize,
  });
  const entriesOf = messages.map((message) => ({
    message,
    answers: contactMessageFields.safeParse(safeJson(message.answers)).data ?? {},
  }));
  const live = publishedContactLabels(published);
  const missing = entriesOf.some(({ answers }) => Object.keys(answers).some((id) => !live[id]));
  const labels = missing
    ? { ...draftContactLabels(await readDraftForPanel(scopeOf(), panel.siteId)), ...live }
    : live;
  return {
    ...panel,
    next,
    paged: before !== undefined,
    retentionDays: LIMITS.contactRetentionDays,
    messages: entriesOf.map(({ message, answers }) => ({
      id: message.id,
      status: message.status,
      createdAt: message.createdAt,
      entries: Object.entries(answers)
        .filter(([, value]) => value !== '')
        .map(([id, value]) => ({ id, label: labels[id] ?? null, value })),
    })),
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
  } else {
    const outcome = await setFormMessageStatus(
      scope,
      panel.siteId,
      action.messageId,
      action.status,
    );
    if (outcome === 'missing') throw notFound();
  }
  return { ok: true, open: await moduleStaysOpen(userId, rawSiteId) } as const;
}

async function moduleStaysOpen(userId: string, rawSiteId: string | undefined) {
  try {
    await openPanel(userId, rawSiteId, 'contact');
    return true;
  } catch (error) {
    if (error instanceof Response && error.status === 404) return false;
    throw error;
  }
}

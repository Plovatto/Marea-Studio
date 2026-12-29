import { formatDuration } from '@marea/i18n';
import { adminPath } from '@marea/schema';
import type { LoaderFunctionArgs } from 'react-router';
import { Link, redirect } from 'react-router';
import { panelMessages } from '../admin/messages-panel.server.ts';
import {
  ActionForm,
  AdminErrorBoundary,
  adminMeta,
  Confirm,
  label,
  MESSAGE_LABELS,
  t,
  usePageCursor,
  utcStamp,
} from '../admin/panel-ui.tsx';
import { Item, ItemList, NOTE_CLASS, Pill, type PillTone } from '../admin/panel-kit.tsx';
import { PanelShell } from '../admin/panel-shell.tsx';
import { guarded } from '../auth/guard.server.ts';
import { useLocale } from '../components/use-locale.ts';
import type { Route } from './+types/admin-messages.ts';

export const loader = guarded(
  'authenticated',
  async ({ params, request }: LoaderFunctionArgs, session) => {
    const page = await panelMessages(
      session.user.id,
      params.siteId,
      new URL(request.url).searchParams.get('antes'),
    );
    if (page.paged && page.messages.length === 0)
      throw redirect(`${adminPath(page.siteId)}/mensagens`);
    return page;
  },
);

const STATUS_TONES = {
  new: 'ok',
  read: 'neutral',
  handled: 'neutral',
} as const satisfies Record<keyof typeof MESSAGE_LABELS, PillTone>;

export const meta = adminMeta;
export const ErrorBoundary = AdminErrorBoundary;

export default function AdminMessages({ loaderData }: Route.ComponentProps) {
  const locale = useLocale();
  const { siteId, name, modules, messages, next, retentionDays } = loaderData;
  const stamp = utcStamp(locale);
  const cursor = usePageCursor();
  const act = { siteId, to: '/mensagens/acao' } as const;

  return (
    <PanelShell siteId={siteId} name={name} modules={modules}>
      <p className={NOTE_CLASS}>
        {t(locale, 'messagesRetention', {
          duration: formatDuration(locale, 'day', retentionDays),
        })}
      </p>
      {messages.length === 0 ? <p className={NOTE_CLASS}>{t(locale, 'messagesEmpty')}</p> : null}
      <ItemList>
        {messages.map((message) => {
          const keep = { messageId: message.id, ...(cursor ? { antes: cursor } : {}) };
          return (
            <Item key={message.id}>
              <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                <Pill tone={label(STATUS_TONES, message.status)}>
                  {t(locale, label(MESSAGE_LABELS, message.status))}
                </Pill>{' '}
                · {t(locale, 'messageReceived')} {stamp.format(message.createdAt)}
              </p>
              <dl className="grid gap-1">
                {message.entries.map((entry) => (
                  <div key={entry.id}>
                    <dt className="font-semibold wrap-anywhere">
                      {entry.label ?? t(locale, 'msgFieldGone')}
                    </dt>
                    <dd className="whitespace-pre-wrap wrap-anywhere">{entry.value}</dd>
                  </div>
                ))}
              </dl>
              <div className="grid gap-2">
                {message.status === 'new' ? (
                  <ActionForm
                    {...act}
                    fields={{ ...keep, action: 'mark', status: 'read' }}
                    submit="msgMarkRead"
                  />
                ) : null}
                {message.status === 'handled' ? null : (
                  <ActionForm
                    {...act}
                    fields={{ ...keep, action: 'mark', status: 'handled' }}
                    submit="msgMarkHandled"
                  />
                )}
                <ActionForm {...act} fields={{ ...keep, action: 'delete' }} submit="msgDelete">
                  <Confirm text="actConfirmDelete" />
                </ActionForm>
              </div>
            </Item>
          );
        })}
      </ItemList>
      {next ? (
        <Link
          to={`${adminPath(siteId)}/mensagens?antes=${next}`}
          className="inline-flex min-h-11 items-center font-semibold underline"
        >
          {t(locale, 'msgOlder')}
        </Link>
      ) : null}
    </PanelShell>
  );
}

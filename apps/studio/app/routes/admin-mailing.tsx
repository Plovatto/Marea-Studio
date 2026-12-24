import { adminPath } from '@marea/schema';
import type { LoaderFunctionArgs } from 'react-router';
import { Link, redirect } from 'react-router';
import { panelMailing } from '../admin/mailing-panel.server.ts';
import {
  ActionForm,
  AdminErrorBoundary,
  adminMeta,
  Confirm,
  t,
  usePageCursor,
  utcStamp,
} from '../admin/panel-ui.tsx';
import { Item, ItemList, NOTE_CLASS } from '../admin/panel-kit.tsx';
import { PanelShell } from '../admin/panel-shell.tsx';
import { guarded } from '../auth/guard.server.ts';
import { useLocale } from '../components/use-locale.ts';
import type { Route } from './+types/admin-mailing.ts';

export const loader = guarded(
  'authenticated',
  async ({ params, request }: LoaderFunctionArgs, session) => {
    const page = await panelMailing(
      session.user.id,
      params.siteId,
      new URL(request.url).searchParams.get('antes'),
    );
    if (page.paged && page.contacts.length === 0) throw redirect(`${adminPath(page.siteId)}/lista`);
    return page;
  },
);

export const meta = adminMeta;
export const ErrorBoundary = AdminErrorBoundary;

export default function AdminMailing({ loaderData }: Route.ComponentProps) {
  const locale = useLocale();
  const { siteId, name, modules, contacts, next, total, limit } = loaderData;
  const stamp = utcStamp(locale);
  const cursor = usePageCursor();
  const act = { siteId, to: '/lista/acao' } as const;

  return (
    <PanelShell siteId={siteId} name={name} modules={modules}>
      <p className={NOTE_CLASS}>{t(locale, 'mailingNote')}</p>
      <p className="font-semibold">
        {t(locale, 'homeMailingTotal')}: {total} / {limit}
      </p>
      {total === 0 ? (
        <p className={NOTE_CLASS}>{t(locale, 'mailingEmpty')}</p>
      ) : (
        <a
          href={`${adminPath(siteId)}/lista/baixar`}
          className="inline-flex min-h-11 items-center font-semibold underline"
        >
          {t(locale, 'mailingDownload')}
        </a>
      )}
      <ItemList>
        {contacts.map((contact) => (
          <Item key={contact.id}>
            <p className="font-semibold wrap-anywhere">{contact.email}</p>
            <p>
              {t(locale, 'mailingJoined')}: {stamp.format(contact.consentedAt)}
            </p>
            <ActionForm
              {...act}
              fields={{
                contactId: contact.id,
                action: 'delete',
                ...(cursor ? { antes: cursor } : {}),
              }}
              submit="mailingRemove"
            >
              <Confirm text="actConfirmDelete" />
            </ActionForm>
          </Item>
        ))}
      </ItemList>
      {next ? (
        <Link
          to={`${adminPath(siteId)}/lista?antes=${next}`}
          className="inline-flex min-h-11 items-center font-semibold underline"
        >
          {t(locale, 'mailingOlder')}
        </Link>
      ) : null}
    </PanelShell>
  );
}

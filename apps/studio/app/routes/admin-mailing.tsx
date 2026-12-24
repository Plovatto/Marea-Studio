import { adminPath } from '@marea/schema';
import type { LoaderFunctionArgs } from 'react-router';
import { Link, redirect } from 'react-router';
import { panelMailing } from '../admin/mailing-panel.server.ts';
import {
  ActionForm,
  AdminErrorBoundary,
  adminMeta,
  Confirm,
  PanelShell,
  t,
  usePageCursor,
  utcStamp,
} from '../admin/panel-ui.tsx';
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
      <p>{t(locale, 'mailingNote')}</p>
      <p className="font-semibold">
        {t(locale, 'homeMailingTotal')}: {total} / {limit}
      </p>
      {total === 0 ? (
        <p>{t(locale, 'mailingEmpty')}</p>
      ) : (
        <a href={`${adminPath(siteId)}/lista/baixar`} className="underline">
          {t(locale, 'mailingDownload')}
        </a>
      )}
      <ul className="grid gap-4">
        {contacts.map((contact) => (
          <li key={contact.id} className="grid gap-2 rounded border border-line p-3">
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
          </li>
        ))}
      </ul>
      {next ? (
        <Link to={`${adminPath(siteId)}/lista?antes=${next}`} className="underline">
          {t(locale, 'mailingOlder')}
        </Link>
      ) : null}
    </PanelShell>
  );
}

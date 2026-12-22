import { admin, createTranslator } from '@marea/i18n';
import { Link, type LoaderFunctionArgs } from 'react-router';
import { panelOf } from '../admin/panel.server.ts';
import { guarded } from '../auth/guard.server.ts';
import { Page } from '../components/page.tsx';
import { useLocale } from '../components/use-locale.ts';
import type { Route } from './+types/admin.ts';

const t = createTranslator(admin);

const ROLE_LABELS = {
  owner: 'roleOwner',
  equipe: 'roleEquipe',
  financeiro: 'roleFinanceiro',
} as const;

export const loader = guarded('authenticated', ({ params }: LoaderFunctionArgs, session) =>
  panelOf(session.user.id, params.siteId),
);

export default function Admin({ loaderData }: Route.ComponentProps) {
  const locale = useLocale();
  const role = ROLE_LABELS[loaderData.role as keyof typeof ROLE_LABELS];

  return (
    <Page>
      <h1 className="font-display text-2xl font-[560] wrap-anywhere">
        {t(locale, 'adminTitle')}: {loaderData.name}
      </h1>
      <p>{t(locale, 'adminYourRole', { role: t(locale, role) })}</p>
      <p>{t(locale, 'adminSoon')}</p>
      <Link to="/" className="underline">
        {t(locale, 'adminBack')}
      </Link>
    </Page>
  );
}

import type { LoaderFunctionArgs } from 'react-router';
import { panelHome } from '../admin/plans-panel.server.ts';
import { formatMoney, PanelShell, t } from '../admin/panel-ui.tsx';
import { guarded } from '../auth/guard.server.ts';
import { useLocale } from '../components/use-locale.ts';
import type { Route } from './+types/admin.ts';

export const loader = guarded('authenticated', ({ params }: LoaderFunctionArgs, session) =>
  panelHome(session.user.id, params.siteId),
);

const COUNT_LABELS = {
  active: 'homeActive',
  trial: 'homeTrial',
  past_due: 'homePastDue',
  pending: 'homeWaiting',
} as const;

const COUNTED = ['active', 'trial', 'past_due', 'pending'] as const;

export default function Admin({ loaderData }: Route.ComponentProps) {
  const locale = useLocale();
  const { home } = loaderData;

  return (
    <PanelShell siteId={loaderData.siteId} name={loaderData.name}>
      <dl className="grid gap-3 sm:grid-cols-2">
        <div>
          <dt>{t(locale, 'homeMonthly')}</dt>
          <dd className="font-display text-xl">{formatMoney(locale, home.monthlyMinor)}</dd>
        </div>
        {COUNTED.map((status) => (
          <div key={status}>
            <dt>{t(locale, COUNT_LABELS[status])}</dt>
            <dd className="font-display text-xl">{home.byStatus[status] ?? 0}</dd>
          </div>
        ))}
        <div>
          <dt>{t(locale, 'homeOverdueCharges')}</dt>
          <dd className="font-display text-xl">{home.overdueCharges}</dd>
        </div>
        <div>
          <dt>{t(locale, 'homePendingCharges')}</dt>
          <dd className="font-display text-xl">{home.pendingCharges}</dd>
        </div>
      </dl>
    </PanelShell>
  );
}

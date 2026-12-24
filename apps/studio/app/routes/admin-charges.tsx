import type { LoaderFunctionArgs } from 'react-router';
import { panelCharges } from '../admin/plans-panel.server.ts';
import {
  ActionForm,
  AdminErrorBoundary,
  adminMeta,
  CHARGE_LABELS,
  Confirm,
  formatDay,
  formatMoney,
  label,
  PanelShell,
  t,
} from '../admin/panel-ui.tsx';
import { guarded } from '../auth/guard.server.ts';
import { useLocale } from '../components/use-locale.ts';
import type { Route } from './+types/admin-charges.ts';

export const loader = guarded('authenticated', ({ params }: LoaderFunctionArgs, session) =>
  panelCharges(session.user.id, params.siteId),
);

export const meta = adminMeta;
export const ErrorBoundary = AdminErrorBoundary;

export default function AdminCharges({ loaderData }: Route.ComponentProps) {
  const locale = useLocale();
  const { siteId, name, modules, charges, canManage } = loaderData;
  const act = { siteId, back: 'cobrancas' } as const;

  return (
    <PanelShell siteId={siteId} name={name} modules={modules}>
      {canManage ? null : <p>{t(locale, 'readOnlyNote')}</p>}
      {charges.length === 0 ? <p>{t(locale, 'emptyList')}</p> : null}
      <ul className="grid gap-4">
        {charges.map((charge) => (
          <li key={charge.paymentId} className="grid gap-2 rounded border border-line p-3">
            <p className="font-semibold wrap-anywhere">
              {charge.name} · {charge.email}
            </p>
            <p>
              {t(locale, label(CHARGE_LABELS, charge.status))} ·{' '}
              {formatMoney(locale, charge.amountMinor)} · {t(locale, 'colDue')}:{' '}
              {formatDay(locale, charge.dueDate)}
            </p>
            {canManage && charge.status === 'overdue' ? (
              <ActionForm
                {...act}
                fields={{ action: 'charge_again', paymentId: charge.paymentId }}
                submit="actChargeAgain"
              />
            ) : null}
            {canManage && charge.status === 'paid' ? (
              <ActionForm
                {...act}
                fields={{ action: 'refund', paymentId: charge.paymentId }}
                submit="actRefund"
              >
                <Confirm text="actConfirmRefund" />
              </ActionForm>
            ) : null}
          </li>
        ))}
      </ul>
    </PanelShell>
  );
}

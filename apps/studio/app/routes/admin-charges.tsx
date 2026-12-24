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
  t,
} from '../admin/panel-ui.tsx';
import { Item, ItemList, NOTE_CLASS, Pill, type PillTone } from '../admin/panel-kit.tsx';
import { PanelShell } from '../admin/panel-shell.tsx';
import { guarded } from '../auth/guard.server.ts';
import { useLocale } from '../components/use-locale.ts';
import type { Route } from './+types/admin-charges.ts';

export const loader = guarded('authenticated', ({ params }: LoaderFunctionArgs, session) =>
  panelCharges(session.user.id, params.siteId),
);

const STATUS_TONES = {
  pending: 'neutral',
  paid: 'ok',
  overdue: 'alert',
  refunded: 'neutral',
  canceled: 'neutral',
} as const satisfies Record<keyof typeof CHARGE_LABELS, PillTone>;

export const meta = adminMeta;
export const ErrorBoundary = AdminErrorBoundary;

export default function AdminCharges({ loaderData }: Route.ComponentProps) {
  const locale = useLocale();
  const { siteId, name, modules, charges, canManage } = loaderData;
  const act = { siteId, back: 'cobrancas' } as const;

  return (
    <PanelShell siteId={siteId} name={name} modules={modules}>
      {canManage ? null : <p className={NOTE_CLASS}>{t(locale, 'readOnlyNote')}</p>}
      {charges.length === 0 ? <p className={NOTE_CLASS}>{t(locale, 'emptyList')}</p> : null}
      <ItemList>
        {charges.map((charge) => (
          <Item key={charge.paymentId}>
            <p className="font-semibold wrap-anywhere">
              {charge.name} · {charge.email}
            </p>
            <p className="flex flex-wrap items-center gap-2 text-sm">
              <Pill tone={label(STATUS_TONES, charge.status)}>
                {t(locale, label(CHARGE_LABELS, charge.status))}
              </Pill>{' '}
              · {formatMoney(locale, charge.amountMinor)} · {t(locale, 'colDue')}:{' '}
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
          </Item>
        ))}
      </ItemList>
    </PanelShell>
  );
}

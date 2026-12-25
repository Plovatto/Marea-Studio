import type { LoaderFunctionArgs } from 'react-router';
import { panelSubscribers } from '../admin/plans-panel.server.ts';
import {
  ActionForm,
  AdminErrorBoundary,
  adminMeta,
  CYCLE_LABELS,
  formatDay,
  formatMoney,
  label,
  SUBSCRIBER_LABELS,
  t,
} from '../admin/panel-ui.tsx';
import { Item, ItemList, NOTE_CLASS, Pill, type PillTone } from '../admin/panel-kit.tsx';
import { PanelShell } from '../admin/panel-shell.tsx';
import { CancelForm, ChangePlanForm, ExtraDaysForm } from '../admin/subscriber-forms.tsx';
import { guarded } from '../auth/guard.server.ts';
import { useLocale } from '../components/use-locale.ts';
import type { Route } from './+types/admin-subscribers.ts';

export const loader = guarded('authenticated', ({ params }: LoaderFunctionArgs, session) =>
  panelSubscribers(session.user.id, params.siteId),
);

const STATUS_TONES = {
  pending: 'neutral',
  trial: 'ok',
  active: 'ok',
  past_due: 'alert',
  canceled: 'neutral',
} as const satisfies Record<keyof typeof SUBSCRIBER_LABELS, PillTone>;

export const meta = adminMeta;
export const ErrorBoundary = AdminErrorBoundary;

export default function AdminSubscribers({ loaderData }: Route.ComponentProps) {
  const locale = useLocale();
  const { siteId, name, modules, subscribers, choices, canManage, today } = loaderData;
  const act = { siteId, back: 'assinantes' } as const;

  return (
    <PanelShell siteId={siteId} name={name} modules={modules}>
      {canManage ? null : <p className={NOTE_CLASS}>{t(locale, 'readOnlyNote')}</p>}
      {subscribers.length === 0 ? <p className={NOTE_CLASS}>{t(locale, 'emptyList')}</p> : null}
      <ItemList>
        {subscribers.map((person) => {
          const from = person.openDueDate ?? today;
          return (
            <Item key={person.id}>
              <p className="font-semibold wrap-anywhere">
                {person.name} · {person.email}
              </p>
              <p className="flex flex-wrap items-center gap-2 text-sm">
                {t(locale, 'colStatus')}:{' '}
                <Pill tone={label(STATUS_TONES, person.status)}>
                  {t(locale, label(SUBSCRIBER_LABELS, person.status))}
                </Pill>{' '}
                · {formatMoney(locale, person.amountMinor)} (
                {t(locale, label(CYCLE_LABELS, person.cycle))})
                {person.openDueDate
                  ? ` · ${t(locale, 'colDue')}: ${formatDay(locale, person.openDueDate)}`
                  : ''}
              </p>
              {canManage && person.status !== 'canceled' ? (
                <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
                  <ExtraDaysForm {...act} subscriberId={person.id} from={from} />
                  <ActionForm
                    {...act}
                    fields={{ action: 'free_month', subscriberId: person.id, from }}
                    submit="actFreeMonth"
                  />
                  {choices.length > 0 ? (
                    <ChangePlanForm {...act} subscriberId={person.id} choices={choices} />
                  ) : null}
                  <CancelForm {...act} subscriberId={person.id} />
                </div>
              ) : null}
            </Item>
          );
        })}
      </ItemList>
    </PanelShell>
  );
}

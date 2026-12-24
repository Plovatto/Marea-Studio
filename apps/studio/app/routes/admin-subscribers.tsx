import type { LoaderFunctionArgs } from 'react-router';
import { panelSubscribers } from '../admin/plans-panel.server.ts';
import {
  ActionForm,
  AdminErrorBoundary,
  adminMeta,
  Confirm,
  CYCLE_LABELS,
  formatDay,
  formatMoney,
  label,
  PanelShell,
  SUBSCRIBER_LABELS,
  t,
} from '../admin/panel-ui.tsx';
import { guarded } from '../auth/guard.server.ts';
import { useLocale } from '../components/use-locale.ts';
import type { Route } from './+types/admin-subscribers.ts';

export const loader = guarded('authenticated', ({ params }: LoaderFunctionArgs, session) =>
  panelSubscribers(session.user.id, params.siteId),
);

export const meta = adminMeta;
export const ErrorBoundary = AdminErrorBoundary;

export default function AdminSubscribers({ loaderData }: Route.ComponentProps) {
  const locale = useLocale();
  const { siteId, name, modules, subscribers, choices, canManage, today } = loaderData;
  const act = { siteId, back: 'assinantes' } as const;

  return (
    <PanelShell siteId={siteId} name={name} modules={modules}>
      {canManage ? null : <p>{t(locale, 'readOnlyNote')}</p>}
      {subscribers.length === 0 ? <p>{t(locale, 'emptyList')}</p> : null}
      <ul className="grid gap-4">
        {subscribers.map((person) => {
          const from = person.openDueDate ?? today;
          return (
            <li key={person.id} className="grid gap-2 rounded border border-line p-3">
              <p className="font-semibold wrap-anywhere">
                {person.name} · {person.email}
              </p>
              <p>
                {t(locale, 'colStatus')}: {t(locale, label(SUBSCRIBER_LABELS, person.status))} ·{' '}
                {formatMoney(locale, person.amountMinor)} (
                {t(locale, label(CYCLE_LABELS, person.cycle))})
                {person.openDueDate
                  ? ` · ${t(locale, 'colDue')}: ${formatDay(locale, person.openDueDate)}`
                  : ''}
              </p>
              {canManage && person.status !== 'canceled' ? (
                <div className="grid gap-2">
                  <ActionForm
                    {...act}
                    fields={{ action: 'extra_days', subscriberId: person.id, from }}
                    submit="actExtraDays"
                  >
                    <label className="grid gap-1">
                      {t(locale, 'actDaysLabel')}
                      <input
                        name="days"
                        type="number"
                        min={1}
                        max={60}
                        defaultValue={7}
                        required
                        className="w-20 rounded border border-line p-1"
                      />
                    </label>
                  </ActionForm>
                  <ActionForm
                    {...act}
                    fields={{ action: 'free_month', subscriberId: person.id, from }}
                    submit="actFreeMonth"
                  />
                  {choices.length > 0 ? (
                    <ActionForm
                      {...act}
                      fields={{ action: 'change_plan', subscriberId: person.id }}
                      submit="actChangePlan"
                    >
                      <label className="grid gap-1">
                        {t(locale, 'actPlanLabel')}
                        <select name="choice" className="rounded border border-line p-1">
                          {choices.map((choice) => (
                            <option
                              key={`${choice.planId}|${choice.cycle}`}
                              value={`${choice.planId}|${choice.cycle}`}
                            >
                              {choice.name} ({t(locale, label(CYCLE_LABELS, choice.cycle))})
                            </option>
                          ))}
                        </select>
                      </label>
                    </ActionForm>
                  ) : null}
                  <ActionForm
                    {...act}
                    fields={{ action: 'cancel', subscriberId: person.id }}
                    submit="actCancel"
                  >
                    <Confirm text="actConfirmCancel" />
                  </ActionForm>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </PanelShell>
  );
}

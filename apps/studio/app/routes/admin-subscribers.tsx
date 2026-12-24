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
  SUBSCRIBER_LABELS,
  t,
} from '../admin/panel-ui.tsx';
import {
  FIELD_CLASS,
  Item,
  ItemList,
  NOTE_CLASS,
  Pill,
  type PillTone,
} from '../admin/panel-kit.tsx';
import { PanelShell } from '../admin/panel-shell.tsx';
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
                        className={FIELD_CLASS}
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
                      <label className="grid max-w-full min-w-0 gap-1">
                        {t(locale, 'actPlanLabel')}
                        <select name="choice" className={`${FIELD_CLASS} w-full min-w-0`}>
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
            </Item>
          );
        })}
      </ItemList>
    </PanelShell>
  );
}

import type { SubscriptionCycle } from '@marea/schema';
import { useLocale } from '../components/use-locale.ts';
import { FIELD_CLASS } from './panel-kit.tsx';
import { ActionForm, Confirm, CYCLE_LABELS, label, t } from './panel-ui.tsx';

interface FormProps {
  siteId: string;
  back: string;
}

interface PersonFormProps extends FormProps {
  subscriberId: string;
}

export interface PlanChoice {
  planId: string;
  name: string;
  cycle: SubscriptionCycle;
}

export function ExtraDaysForm({
  siteId,
  back,
  subscriberId,
  from,
}: Readonly<PersonFormProps & { from: string }>) {
  const locale = useLocale();
  return (
    <ActionForm
      siteId={siteId}
      back={back}
      fields={{ action: 'extra_days', subscriberId, from }}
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
  );
}

export function ChangePlanForm({
  siteId,
  back,
  subscriberId,
  choices,
}: Readonly<PersonFormProps & { choices: readonly PlanChoice[] }>) {
  const locale = useLocale();
  return (
    <ActionForm
      siteId={siteId}
      back={back}
      fields={{ action: 'change_plan', subscriberId }}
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
  );
}

export function CancelForm({ siteId, back, subscriberId }: Readonly<PersonFormProps>) {
  return (
    <ActionForm
      siteId={siteId}
      back={back}
      fields={{ action: 'cancel', subscriberId }}
      submit="actCancel"
    >
      <Confirm text="actConfirmCancel" />
    </ActionForm>
  );
}

export function ChargeAgainForm({
  siteId,
  back,
  paymentId,
}: Readonly<FormProps & { paymentId: string }>) {
  return (
    <ActionForm
      siteId={siteId}
      back={back}
      fields={{ action: 'charge_again', paymentId }}
      submit="actChargeAgain"
    />
  );
}

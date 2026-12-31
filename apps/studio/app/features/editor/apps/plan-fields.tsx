import { createTranslator, studio, type Locale } from '@marea/i18n';
import { CURRENCIES, PERIODS } from '@marea/schema';
import { Select } from '@marea/ui';
import { defaultCurrency, parseAmount, type Plan } from '../shared/index.ts';
import { TextInput } from '../shared/index.ts';

const t = createTranslator(studio);

const PERIOD_KEYS = { month: 'periodMonth', year: 'periodYear', once: 'periodOnce' } as const;

const formatAmount = (minor: number) => (minor / 100).toFixed(2).replace(/\.00$/, '');

export interface PlanActions {
  set: (path: readonly string[], value: unknown, typing?: boolean) => void;
  currency: (currency: (typeof CURRENCIES)[number]) => void;
  highlight: (highlighted: boolean) => void;
  done: () => void;
}

interface PlanFieldsProps {
  locale: Locale;
  language: string;
  plan: Plan;
  plans: readonly Plan[];
  actions: PlanActions;
}

export function PlanFields({ locale, language, plan, plans, actions }: Readonly<PlanFieldsProps>) {
  const { price } = plan;
  return (
    <>
      <Select
        label={t(locale, 'fieldPriceType')}
        value={price.type}
        options={[
          { value: 'amount', label: t(locale, 'priceAmount') },
          { value: 'on_request', label: t(locale, 'priceOnRequest') },
        ]}
        onChange={(type) => {
          actions.set(
            ['price'],
            type === 'amount'
              ? { type, amount_minor: 0, currency: defaultCurrency(language, plans) }
              : { type },
          );
        }}
      />
      {price.type === 'amount' ? (
        <>
          <TextInput
            label={t(locale, 'fieldAmount')}
            inputMode="decimal"
            value={formatAmount(price.amount_minor)}
            onDone={actions.done}
            onEdit={(text) => {
              const minor = parseAmount(text);
              if (minor === null) return t(locale, 'errorAmount');
              actions.set(['price', 'amount_minor'], minor, true);
              return undefined;
            }}
          />
          <Select
            label={t(locale, 'fieldCurrency')}
            value={price.currency}
            options={CURRENCIES.map((value) => ({ value, label: value }))}
            onChange={actions.currency}
          />
        </>
      ) : null}
      <Select
        label={t(locale, 'fieldPeriod')}
        value={plan.period}
        options={PERIODS.map((value) => ({ value, label: t(locale, PERIOD_KEYS[value]) }))}
        onChange={(value) => {
          actions.set(['period'], value);
        }}
      />
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={plan.highlighted}
          onChange={(event) => {
            actions.highlight(event.target.checked);
          }}
        />
        {t(locale, 'fieldHighlighted')}
      </label>
    </>
  );
}

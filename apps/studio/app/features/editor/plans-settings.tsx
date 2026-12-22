import type { PlansSettings } from '@marea/apps-kit';
import { apps as appsCatalog, createTranslator, type Locale } from '@marea/i18n';
import { BILLING_CYCLES, LIMITS, type PlansConfig } from '@marea/schema';
import { Field, Select, Switch } from '@marea/ui';
import { useState } from 'react';

const t = createTranslator(appsCatalog);

const CYCLE_LABELS = {
  mensal: 'plansCycleMensal',
  anual: 'plansCycleAnual',
  ambos: 'plansCycleAmbos',
} as const;

const RULES = [
  ['reminder', 'plansReminder'],
  ['selfCancel', 'plansSelfCancel'],
  ['planChange', 'plansPlanChange'],
] as const;

const DEFAULT_TRIAL_DAYS = 7;

interface CountFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  onCommit: (value: number) => void;
}

function CountField({ label, value, min, max, onCommit }: Readonly<CountFieldProps>) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Field
      label={label}
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      value={draft ?? String(value)}
      onChange={(event) => {
        setDraft(event.target.value);
        const typed = Number.parseInt(event.target.value, 10);
        if (!Number.isNaN(typed)) onCommit(Math.min(Math.max(typed, min), max));
      }}
      onBlur={() => {
        setDraft(null);
      }}
    />
  );
}

interface PlansSettingsProps {
  locale: Locale;
  config: PlansConfig;
  onChange: (settings: PlansSettings) => void;
}

export function PlansSettingsForm({ locale, config, onChange }: Readonly<PlansSettingsProps>) {
  const { billing, trial, rules } = config;
  const update = (patch: Partial<PlansSettings>) => {
    onChange({ billing, trial, rules, ...patch });
  };

  return (
    <div className="grid gap-3">
      <h4 className="font-semibold">{t(locale, 'plansSettings')}</h4>
      <p className="text-muted">{t(locale, 'plansEditHint')}</p>
      <Select
        label={t(locale, 'plansCycle')}
        value={billing.cycle}
        options={BILLING_CYCLES.map((cycle) => ({
          value: cycle,
          label: t(locale, CYCLE_LABELS[cycle]),
        }))}
        onChange={(cycle) => {
          update({
            billing: { cycle, annualDiscount: cycle === 'ambos' ? billing.annualDiscount : 0 },
          });
        }}
      />
      {billing.cycle === 'ambos' ? (
        <CountField
          label={t(locale, 'plansDiscount')}
          value={billing.annualDiscount}
          min={0}
          max={LIMITS.annualDiscount}
          onCommit={(annualDiscount) => {
            update({ billing: { cycle: billing.cycle, annualDiscount } });
          }}
        />
      ) : null}
      <Switch
        label={t(locale, 'plansTrialOn')}
        checked={trial.on}
        onChange={(on) => {
          update({ trial: on ? { on, days: DEFAULT_TRIAL_DAYS, askCard: false } : { on } });
        }}
      />
      {trial.on ? (
        <>
          <CountField
            label={t(locale, 'plansTrialDays')}
            value={trial.days}
            min={1}
            max={LIMITS.trialDays}
            onCommit={(days) => {
              update({ trial: { on: true, askCard: trial.askCard, days } });
            }}
          />
          <Switch
            label={t(locale, 'plansTrialCard')}
            checked={trial.askCard}
            onChange={(askCard) => {
              update({ trial: { on: true, days: trial.days, askCard } });
            }}
          />
        </>
      ) : null}
      {RULES.map(([rule, label]) => (
        <Switch
          key={rule}
          label={t(locale, label)}
          checked={rules[rule]}
          onChange={(checked) => {
            update({ rules: { ...rules, [rule]: checked } });
          }}
        />
      ))}
    </div>
  );
}

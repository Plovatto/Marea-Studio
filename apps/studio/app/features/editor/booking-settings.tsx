import type { BookingSettings } from '@marea/apps-kit';
import { booking as bookingCatalog, createTranslator, type Locale } from '@marea/i18n';
import {
  BOOKING_CONFIRM,
  BOOKING_MINUTES,
  BOOKING_STEPS,
  BOOKING_TIME_ZONES,
  bookingConfigSchema,
  LIMITS,
  type BookingConfig,
  type BookingConfirm,
  type BookingService,
  type Language,
} from '@marea/schema';
import { Button, Segmented, Select, ToggleChips } from '@marea/ui';
import { useState } from 'react';
import { AppSettings } from './app-frame.tsx';
import {
  fits,
  settingsOf,
  TIME_CHOICES,
  timeText,
  withDay,
  withNewService,
  withoutService,
  withService,
  zoneLabel,
} from './booking-form.ts';
import { DraftText } from './draft-text.tsx';

const t = createTranslator(bookingCatalog);

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

const SUNDAY = Date.UTC(2021, 0, 3);

const DAY_MS = 86_400_000;

const weekdayName = (locale: Locale, day: number) =>
  new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(
    new Date(SUNDAY + day * DAY_MS),
  );

export interface BookingActions {
  onEnable: () => void;
  onDisable: () => void;
  onConfig: (settings: BookingSettings, editing?: string) => void;
  onDone: () => void;
}

type Issue = 'hours' | 'days' | null;

const nameRule = bookingConfigSchema.shape.services.element.shape.name;

interface SettingsProps {
  locale: Locale;
  language: Language;
  config: BookingConfig;
  hostName: string | undefined;
  actions: BookingActions;
}

interface ServiceProps {
  locale: Locale;
  service: BookingService;
  removable: boolean;
  onName: (name: string) => void;
  onMinutes: (minutes: BookingService['minutes']) => void;
  onRemove: () => void;
  onDone: () => void;
}

const minuteOptions = (locale: Locale, choices: readonly number[]) =>
  choices.map((minutes) => ({
    value: String(minutes),
    label: t(locale, 'minutesOption', { n: minutes }),
  }));

const MINUTE_VALUES = new Map(BOOKING_MINUTES.map((minutes) => [String(minutes), minutes]));

const STEP_VALUES = new Map(BOOKING_STEPS.map((step) => [String(step), step]));

const timeOptions = (choices: readonly number[]) =>
  choices.map((minutes) => ({ value: String(minutes), label: timeText(minutes) }));

function ServiceFields({
  locale,
  service,
  removable,
  onName,
  onMinutes,
  onRemove,
  onDone,
}: Readonly<ServiceProps>) {
  return (
    <fieldset className="grid min-w-0 gap-2 rounded-lg border-2 border-ink p-3">
      <legend className="px-1 font-semibold wrap-anywhere">{service.name}</legend>
      <DraftText
        rule={nameRule}
        multiline={false}
        label={t(locale, 'serviceName')}
        error={t(locale, 'nameInvalid', { max: LIMITS.bookingServiceName })}
        value={service.name}
        onCommit={onName}
        onDone={onDone}
      />
      <Select
        label={t(locale, 'minutesLabel')}
        value={String(service.minutes)}
        options={minuteOptions(locale, BOOKING_MINUTES)}
        onChange={(value) => {
          const minutes = MINUTE_VALUES.get(value);
          if (minutes !== undefined) onMinutes(minutes);
        }}
      />
      <Button variant="secondary" disabled={!removable} onClick={onRemove}>
        {t(locale, 'removeService', { name: service.name })}
      </Button>
    </fieldset>
  );
}

export function BookingSettingsForm({
  locale,
  language,
  config,
  hostName,
  actions,
}: Readonly<SettingsProps>) {
  const { onConfig, onDone } = actions;
  const [issue, setIssue] = useState<Issue>(null);
  const current = settingsOf(config);
  const apply = (next: BookingSettings, failure: Exclude<Issue, null>, editing?: string) => {
    if (!fits(config, next)) {
      setIssue(failure);
      return;
    }
    setIssue(null);
    onConfig(next, editing);
  };
  const full = config.services.length >= LIMITS.bookingServices;
  return (
    <AppSettings locale={locale} title={t(locale, 'settings')} hostName={hostName}>
      {config.ownerSaved ? (
        <p role="status" className="text-muted">
          {t(locale, 'saved')}
        </p>
      ) : (
        <div className="grid gap-2 rounded-lg border-2 border-ink p-3">
          <p role="status">{t(locale, 'unsaved')}</p>
          <Button
            onClick={() => {
              onConfig(current);
            }}
          >
            {t(locale, 'confirmSettings')}
          </Button>
        </div>
      )}
      <h5 className="font-semibold">{t(locale, 'servicesLabel')}</h5>
      {config.services.map((service) => (
        <ServiceFields
          key={service.id}
          locale={locale}
          service={service}
          removable={config.services.length > 1}
          onName={(name) => {
            apply(
              withService(current, service.id, { name }),
              'hours',
              `booking:service:${service.id}`,
            );
          }}
          onMinutes={(minutes) => {
            apply(withService(current, service.id, { minutes }), 'hours');
          }}
          onRemove={() => {
            apply(withoutService(current, service.id), 'hours');
          }}
          onDone={onDone}
        />
      ))}
      <Button
        variant="secondary"
        disabled={full}
        onClick={() => {
          apply(withNewService(current, t(language, 'newService')), 'hours');
        }}
      >
        {t(locale, 'addService')}
      </Button>
      {full ? (
        <p role="status" className="text-muted">
          {t(locale, 'servicesFull', { max: LIMITS.bookingServices })}
        </p>
      ) : null}
      <ToggleChips
        label={t(locale, 'daysLabel')}
        values={config.days.map(String)}
        options={WEEKDAYS.map((day) => ({
          value: String(day),
          label: weekdayName(locale, day),
        }))}
        full={false}
        fullHint=""
        onToggle={(value) => {
          apply(withDay(current, Number(value)), 'days');
        }}
      />
      {issue === 'days' ? (
        <p role="alert" className="rounded-lg border-2 border-ink p-3">
          {t(locale, 'daysNeeded')}
        </p>
      ) : null}
      <Select
        label={t(locale, 'opensLabel')}
        value={String(config.opens)}
        options={timeOptions(TIME_CHOICES.slice(0, -1))}
        onChange={(value) => {
          apply({ ...current, opens: Number(value) }, 'hours');
        }}
      />
      <Select
        label={t(locale, 'closesLabel')}
        value={String(config.closes)}
        options={timeOptions(TIME_CHOICES.slice(1))}
        onChange={(value) => {
          apply({ ...current, closes: Number(value) }, 'hours');
        }}
      />
      {issue === 'hours' ? (
        <p role="alert" className="rounded-lg border-2 border-ink p-3">
          {t(locale, 'hoursInvalid')}
        </p>
      ) : null}
      <Select
        label={t(locale, 'stepLabel')}
        value={String(config.step)}
        options={minuteOptions(locale, BOOKING_STEPS)}
        onChange={(value) => {
          const step = STEP_VALUES.get(value);
          if (step !== undefined) apply({ ...current, step }, 'hours');
        }}
      />
      <Select
        label={t(locale, 'zoneLabel')}
        value={config.timeZone}
        options={BOOKING_TIME_ZONES.map((zone) => ({ value: zone, label: zoneLabel(zone) }))}
        onChange={(timeZone) => {
          apply({ ...current, timeZone }, 'hours');
        }}
      />
      <p className="text-muted">{t(locale, 'zoneHint')}</p>
      <Segmented<BookingConfirm>
        label={t(locale, 'confirmLabel')}
        showLabel
        value={config.confirm}
        options={BOOKING_CONFIRM.map((confirm) => ({
          value: confirm,
          label: t(locale, confirm === 'auto' ? 'confirmAuto' : 'confirmApproval'),
        }))}
        onChange={(confirm) => {
          apply({ ...current, confirm }, 'hours');
        }}
      />
    </AppSettings>
  );
}

import { createSiteTranslator, type Locale } from '@marea/i18n';
import { LIMITS, SUBSCRIBER_LIMITS, type BookingService, type PhoneCountry } from '@marea/schema';
import { Fragment, useMemo, type ReactNode } from 'react';
import { countryOptions } from './booking-countries.ts';
import { dayText, serviceText } from './booking-format.ts';

const t = createSiteTranslator('bookingSend');

export type GuestField = 'name' | 'phone' | 'email';

export type Field = 'day' | 'time' | GuestField;

export type Wrong = Partial<Record<Field, string | undefined>>;

export const fieldId = (sectionId: string, field: Field | 'service' | 'country') =>
  `${sectionId}-${field}`;

const invalidOf = (id: string, error: string | undefined) => ({
  'aria-invalid': error === undefined ? undefined : (true as const),
  'aria-describedby': error === undefined ? undefined : `${id}-error`,
});

interface LabelledProps {
  id: string;
  label: string;
  error: string | undefined;
  children: ReactNode;
}

function Labelled({ id, label, error, children }: Readonly<LabelledProps>) {
  return (
    <div className="mb-contact-field">
      <label className="mb-contact-label" htmlFor={id}>
        {label}
      </label>
      {children}
      {error === undefined ? null : (
        <p className="mb-contact-error" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

interface ChoiceProps {
  sectionId: string;
  lang: Locale;
  services: readonly BookingService[];
  serviceId: string;
  days: readonly string[];
  day: string;
  error: string | undefined;
  onService: (serviceId: string) => void;
  onDay: (day: string) => void;
}

export function ServiceAndDay({
  sectionId,
  lang,
  services,
  serviceId,
  days,
  day,
  error,
  onService,
  onDay,
}: Readonly<ChoiceProps>) {
  const serviceControl = fieldId(sectionId, 'service');
  const dayControl = fieldId(sectionId, 'day');
  const only = services.length === 1 ? services[0] : undefined;
  return (
    <>
      {only ? (
        <div className="mb-contact-field">
          <span className="mb-contact-label">{t(lang, 'serviceLabel')}</span>
          <p className="mb-booking-service">{serviceText(only, lang)}</p>
        </div>
      ) : (
        <Labelled id={serviceControl} label={t(lang, 'serviceLabel')} error={undefined}>
          <select
            id={serviceControl}
            className="mb-contact-input"
            value={serviceId}
            onChange={(event) => {
              onService(event.target.value);
            }}
          >
            {services.map((service) => (
              <option key={service.id} value={service.id}>
                {serviceText(service, lang)}
              </option>
            ))}
          </select>
        </Labelled>
      )}
      <Labelled id={dayControl} label={t(lang, 'dayLabel')} error={error}>
        <select
          id={dayControl}
          className="mb-contact-input"
          value={day}
          {...invalidOf(dayControl, error)}
          onChange={(event) => {
            onDay(event.target.value);
          }}
        >
          <option value="">{t(lang, 'dayChoose')}</option>
          {days.map((candidate) => (
            <option key={candidate} value={candidate}>
              {dayText(lang, candidate)}
            </option>
          ))}
        </select>
      </Labelled>
    </>
  );
}

interface GuestProps {
  sectionId: string;
  lang: Locale;
  values: Readonly<Record<GuestField, string>>;
  country: PhoneCountry;
  wrong: Wrong;
  onChange: (field: GuestField, value: string) => void;
  onCountry: (country: PhoneCountry) => void;
}

const GUEST_CONTROLS = {
  name: { type: 'text', autoComplete: 'name', max: LIMITS.bookingName, label: 'nameLabel' },
  phone: { type: 'tel', autoComplete: 'tel', max: LIMITS.bookingPhoneInput, label: 'phoneLabel' },
  email: {
    type: 'email',
    autoComplete: 'email',
    max: SUBSCRIBER_LIMITS.email,
    label: 'emailLabel',
  },
} as const;

const GUEST_ORDER = ['name', 'phone', 'email'] as const;

function CountryField({
  sectionId,
  lang,
  country,
  onCountry,
}: Readonly<Pick<GuestProps, 'sectionId' | 'lang' | 'country' | 'onCountry'>>) {
  const id = fieldId(sectionId, 'country');
  const options = useMemo(() => countryOptions(lang), [lang]);
  return (
    <Labelled id={id} label={t(lang, 'countryLabel')} error={undefined}>
      <select
        id={id}
        className="mb-contact-input"
        autoComplete="country"
        value={country}
        onChange={(event) => {
          const chosen = options.find((option) => option.id === event.target.value);
          if (chosen) onCountry(chosen.id);
        }}
      >
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.text}
          </option>
        ))}
      </select>
    </Labelled>
  );
}

export function GuestFields({
  sectionId,
  lang,
  values,
  country,
  wrong,
  onChange,
  onCountry,
}: Readonly<GuestProps>) {
  return (
    <>
      {GUEST_ORDER.map((field) => {
        const control = GUEST_CONTROLS[field];
        const id = fieldId(sectionId, field);
        return (
          <Fragment key={field}>
            {field === 'phone' ? (
              <CountryField
                sectionId={sectionId}
                lang={lang}
                country={country}
                onCountry={onCountry}
              />
            ) : null}
            <Labelled id={id} label={t(lang, control.label)} error={wrong[field]}>
              <input
                id={id}
                className="mb-contact-input"
                type={control.type}
                autoComplete={control.autoComplete}
                maxLength={control.max}
                value={values[field]}
                {...invalidOf(id, wrong[field])}
                onChange={(event) => {
                  onChange(field, event.target.value);
                }}
              />
            </Labelled>
            {field === 'phone' ? <p className="mb-contact-note">{t(lang, 'phoneHint')}</p> : null}
          </Fragment>
        );
      })}
      <p className="mb-contact-note">{t(lang, 'contactHint')}</p>
    </>
  );
}

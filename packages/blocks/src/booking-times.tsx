import { bookingSend, createTranslator, type Locale } from '@marea/i18n';
import type { BookingTimeZone } from '@marea/schema';
import { timeTexts } from './booking-format.ts';
import type { BookingProblem } from './booking-submit.ts';

const t = createTranslator(bookingSend);

export type TimesState =
  | { phase: 'loading' }
  | { phase: 'failed'; problem: BookingProblem }
  | { phase: 'ready'; starts: readonly number[] };

interface TimesProps {
  id: string;
  lang: Locale;
  timeZone: BookingTimeZone;
  state: TimesState;
  chosen: number | undefined;
  disabled: boolean;
  error: string | undefined;
  say: (problem: BookingProblem) => string;
  onChoose: (start: number) => void;
  onRetry: () => void;
}

const FIXED = new Set<BookingProblem>(['booking.stale', 'booking.unavailable']);

function Body({
  id,
  lang,
  timeZone,
  state,
  chosen,
  disabled,
  say,
  onChoose,
  onRetry,
}: Readonly<TimesProps>) {
  if (state.phase === 'loading') return <p role="status">{t(lang, 'timesLoading')}</p>;
  if (state.phase === 'failed') {
    return (
      <>
        <p className="mb-contact-error" role="alert">
          {t(lang, 'timesFailed')} {say(state.problem)}
        </p>
        {FIXED.has(state.problem) ? null : (
          <button
            type="button"
            className="mb-contact-again"
            onClick={() => {
              onRetry();
              document.getElementById(id)?.focus();
            }}
          >
            {t(lang, 'retry')}
          </button>
        )}
      </>
    );
  }
  const labels = timeTexts(lang, timeZone, state.starts);
  return (
    <>
      <div className="mb-booking-grid">
        {state.starts.map((start, index) => (
          <label key={start} className="mb-booking-time">
            <input
              type="radio"
              name={`${id}-choice`}
              value={String(start)}
              checked={chosen === start}
              disabled={disabled}
              onChange={() => {
                onChoose(start);
              }}
            />
            <span>{labels[index]}</span>
          </label>
        ))}
      </div>
      <p className="mb-contact-note" role="status">
        {state.starts.length === 0
          ? t(lang, 'timesNone')
          : t(lang, 'timesCount', { count: state.starts.length })}
      </p>
    </>
  );
}

export function BookingTimes(props: Readonly<TimesProps>) {
  const { id, lang, error } = props;
  return (
    <fieldset
      className="mb-booking-times"
      id={id}
      tabIndex={-1}
      aria-describedby={error === undefined ? undefined : `${id}-error`}
    >
      <legend className="mb-contact-label">{t(lang, 'timesLabel')}</legend>
      <Body {...props} />
      {error === undefined ? null : (
        <p className="mb-contact-error" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}

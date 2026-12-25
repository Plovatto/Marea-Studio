import { createTranslator, phone, type Locale } from '@marea/i18n';
import { useState } from 'react';

const t = createTranslator(phone);

const STEPS = ['hint1', 'hint2', 'hint3'] as const;

const BUTTON =
  'min-h-11 rounded-[11px] px-5 text-sm font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink';

interface HintsProps {
  locale: Locale;
  onDone: () => void;
}

export function Hints({ locale, onDone }: Readonly<HintsProps>) {
  const [step, setStep] = useState(0);
  const key = STEPS[step] ?? STEPS[0];
  const last = step === STEPS.length - 1;

  return (
    <section
      aria-label={t(locale, 'hintsTitle')}
      data-hints
      className="max-h-[36dvh] flex-none overflow-y-auto border-t border-line bg-panel py-2 pr-1 pl-3.5"
    >
      <div className="flex items-center gap-2">
        <p aria-live="polite" className="min-w-0 flex-1 text-xs text-muted">
          {t(locale, 'hintStep', { step: step + 1, total: STEPS.length })}
        </p>
        <button
          type="button"
          aria-label={t(locale, 'close')}
          title={t(locale, 'close')}
          onClick={onDone}
          className="grid size-11 flex-none place-items-center rounded-[10px] text-text-2 hover:bg-s3 focus-visible:outline-3 focus-visible:outline-ink"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <h3 className="pr-2.5 text-[17px] font-bold">{t(locale, `${key}Title`)}</h3>
      <p className="pr-2.5 text-sm leading-relaxed">{t(locale, `${key}Body`)}</p>
      <div className="flex gap-2 pt-2 pr-2.5">
        {step > 0 ? (
          <button
            type="button"
            onClick={() => {
              setStep(step - 1);
            }}
            className={`${BUTTON} border border-line bg-surface`}
          >
            {t(locale, 'hintBack')}
          </button>
        ) : null}
        <button
          type="button"
          onClick={
            last
              ? onDone
              : () => {
                  setStep(step + 1);
                }
          }
          className={`${BUTTON} bg-action text-on-action`}
        >
          {t(locale, last ? 'hintDone' : 'hintNext')}
        </button>
      </div>
    </section>
  );
}

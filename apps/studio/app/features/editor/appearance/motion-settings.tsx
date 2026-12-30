import { createTranslator, studio, type Locale } from '@marea/i18n';
import {
  ANIMATION_COMBOS,
  EASINGS,
  LIMITS,
  type Animation,
  type AnimationCombo,
  type Site,
} from '@marea/schema';
import { Segmented, Slider } from '@marea/ui';
import { useId, useState } from 'react';
import { applyCombo } from './animation.ts';

const t = createTranslator(studio);

const EASING_KEYS = {
  suave: 'easeSmooth',
  elastico: 'easeSpring',
  rapido: 'easeQuick',
  linear: 'easeSteady',
} as const satisfies Record<Animation['easing'], string>;

const COMBO_KEYS = {
  elegante: ['comboElegant', 'comboElegantHint'],
  divertido: ['comboFun', 'comboFunHint'],
  discreto: ['comboSubtle', 'comboSubtleHint'],
  impactante: ['comboBold', 'comboBoldHint'],
  nenhuma: ['entranceNone', 'comboNoneHint'],
} as const satisfies Record<AnimationCombo, readonly [string, string]>;

const DURATION_MIN = 200;
const LABEL = 'text-xs font-semibold text-text-2';

export function Caption({ text }: Readonly<{ text: string }>) {
  return (
    <span aria-hidden="true" className={LABEL}>
      {text}
    </span>
  );
}

interface MoreSettingsProps {
  locale: Locale;
  current: Animation;
  edit: (next: Partial<Animation>, editing?: string) => void;
  onDone: () => void;
}

export function MoreSettings({ locale, current, edit, onDone }: Readonly<MoreSettingsProps>) {
  const [more, setMore] = useState(false);
  const moreId = useId();
  const seconds = (value: number, digits: number) =>
    new Intl.NumberFormat(locale, {
      style: 'unit',
      unit: 'second',
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value / 1000);
  const duration = Math.max(current.duration, DURATION_MIN);
  const millis = (value: number) =>
    new Intl.NumberFormat(locale, { style: 'unit', unit: 'millisecond' }).format(value);

  return (
    <div className="grid gap-4">
      <button
        type="button"
        aria-expanded={more}
        aria-controls={more ? moreId : undefined}
        onClick={() => {
          setMore(!more);
        }}
        className="flex items-center justify-between border-0 bg-transparent py-1.5 text-[12.5px] font-semibold text-actx"
      >
        {t(locale, 'animMore')}
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          aria-hidden="true"
          className={`transition-transform duration-[250ms] ${more ? 'rotate-180' : ''}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {more ? (
        <div id={moreId} className="grid gap-4">
          <Caption text={t(locale, 'animEasing')} />
          <Segmented<Animation['easing']>
            label={t(locale, 'animEasing')}
            value={current.easing}
            options={EASINGS.map((easing) => ({
              value: easing,
              label: t(locale, EASING_KEYS[easing]),
            }))}
            onChange={(easing) => {
              edit({ easing });
            }}
          />
          {current.entrance === 'nenhuma' ? null : (
            <Slider
              label={t(locale, 'animDuration')}
              min={DURATION_MIN}
              max={LIMITS.animationDuration}
              step={50}
              value={duration}
              shown={seconds(duration, 1)}
              onChange={(value) => {
                edit({ duration: value }, 'duration');
              }}
              onCommit={onDone}
            />
          )}
          <Slider
            label={t(locale, 'animDelay')}
            min={0}
            max={LIMITS.animationDelay}
            step={50}
            value={current.delay}
            shown={seconds(current.delay, 2)}
            onChange={(delay) => {
              edit({ delay }, 'delay');
            }}
            onCommit={onDone}
          />
          {current.stagger === undefined ? null : (
            <Slider
              label={t(locale, 'animStagger')}
              min={0}
              max={LIMITS.animationStagger}
              step={10}
              value={current.stagger}
              shown={millis(current.stagger)}
              onChange={(stagger) => {
                edit({ stagger }, 'stagger');
              }}
              onCommit={onDone}
            />
          )}
        </div>
      ) : null}
    </div>
  );
}

interface ComboPickerProps {
  locale: Locale;
  sectionId: string;
  note: string | undefined;
  change: (operation: (site: Site) => Site, editing?: string) => void;
  replay: () => void;
}

export function ComboPicker({
  locale,
  sectionId,
  note,
  change,
  replay,
}: Readonly<ComboPickerProps>) {
  const noteId = useId();
  return (
    <>
      <Caption text={t(locale, 'animCombos')} />
      <fieldset aria-describedby={note ? noteId : undefined}>
        <legend className="sr-only">{t(locale, 'animCombos')}</legend>
        {note ? (
          <p id={noteId} className="mb-1.5 text-xs leading-normal text-muted">
            {note}
          </p>
        ) : null}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-1.5">
          {ANIMATION_COMBOS.map((combo) => {
            const [name, hint] = COMBO_KEYS[combo];
            return (
              <button
                key={combo}
                type="button"
                onClick={() => {
                  change((site) => applyCombo(site, sectionId, combo));
                  replay();
                }}
                className="flex w-full min-w-0 flex-col items-start gap-[3px] rounded-xl border-[1.5px] border-line bg-surface p-2.5 text-left text-[11.5px] font-medium text-text-2 focus-visible:outline-2 focus-visible:outline-ink"
              >
                <span className="text-[12.5px] font-semibold">{t(locale, name)}</span>
                <span className="text-[11px] leading-[1.35] text-muted">{t(locale, hint)}</span>
              </button>
            );
          })}
        </div>
      </fieldset>
    </>
  );
}

import { createTranslator, purpose as catalog, type Locale } from '@marea/i18n';
import { GOALS, MAX_GOALS, toggleGoal, VIBES, type Goal, type Vibe } from '@marea/schema';
import { ChoiceGrid, ToggleChips } from '@marea/ui';
import { useRef } from 'react';
import type { Purpose } from '../lib/purpose.ts';

const t = createTranslator(catalog);

const GOAL_KEYS = {
  sell: 'goalSell',
  capture_leads: 'goalCaptureLeads',
  book: 'goalBook',
  portfolio: 'goalPortfolio',
  inform: 'goalInform',
  event: 'goalEvent',
  other: 'goalOther',
} as const satisfies Record<Goal, string>;

const VIBE_LOOKS = {
  warm: {
    name: 'vibeWarm',
    description: 'vibeWarmDesc',
    swatch: 'bg-[linear-gradient(135deg,#1a1446,#4f2a80,#b53d7a,#f07a58,#ffd07a)]',
  },
  trustworthy: {
    name: 'vibeTrustworthy',
    description: 'vibeTrustworthyDesc',
    swatch: 'bg-[linear-gradient(135deg,#020b2b,#0a3d91,#1e7fd6,#4cc7dd,#d6fbff)]',
  },
  creative: {
    name: 'vibeCreative',
    description: 'vibeCreativeDesc',
    swatch: 'bg-[linear-gradient(135deg,#00e6a0,#00b8f0,#7a5cff,#ff5fd2)]',
  },
  premium: {
    name: 'vibePremium',
    description: 'vibePremiumDesc',
    swatch: 'bg-[linear-gradient(135deg,#0b1020,#3a4660,#9aa8c4,#e6ecf7,#7d8fb5)]',
  },
  natural: {
    name: 'vibeNatural',
    description: 'vibeNaturalDesc',
    swatch: 'bg-[linear-gradient(135deg,#03161f,#0b3b4a,#127a7a,#5fc4b0,#e2f7ee)]',
  },
} as const satisfies Record<Vibe, { name: string; description: string; swatch: string }>;

const isGoal = (value: string): value is Goal => GOALS.some((goal) => goal === value);

interface PurposeFieldProps {
  locale: Locale;
  purpose: Purpose;
  disabled?: boolean;
  onChange: (purpose: Purpose) => void;
}

export function GoalChips({
  locale,
  purpose,
  disabled = false,
  onChange,
}: Readonly<PurposeFieldProps>) {
  const max = { max: MAX_GOALS };
  return (
    <ToggleChips
      label={t(locale, 'goalsLabel', max)}
      values={purpose.goals}
      options={GOALS.map((goal) => ({ value: goal, label: t(locale, GOAL_KEYS[goal]) }))}
      full={purpose.goals.length >= MAX_GOALS}
      fullHint={t(locale, 'goalsLimit', max)}
      disabled={disabled}
      onToggle={(value) => {
        if (isGoal(value)) onChange({ ...purpose, goals: toggleGoal(purpose.goals, value) });
      }}
    />
  );
}

export function VibePicker({
  locale,
  purpose,
  disabled = false,
  onChange,
}: Readonly<PurposeFieldProps>) {
  const box = useRef<HTMLDivElement>(null);
  return (
    <div ref={box} className="grid min-w-0 gap-2">
      <ChoiceGrid<Vibe | ''>
        label={t(locale, 'vibeLabel')}
        look="vibe"
        showLabel
        value={purpose.vibe ?? ''}
        options={VIBES.map((vibe) => {
          const look = VIBE_LOOKS[vibe];
          const name = t(locale, look.name);
          const description = t(locale, look.description);
          return {
            value: vibe,
            label: `${name}, ${description}`,
            disabled,
            preview: (
              <span className="flex min-w-0 items-center gap-2.5">
                <span className={`block size-10 flex-none rounded-[10px] ${look.swatch}`} />
                <span className="grid min-w-0 gap-0.5 text-left">
                  <span className="text-sm font-semibold wrap-anywhere">{name}</span>
                  <span className="text-xs font-normal wrap-anywhere">{description}</span>
                </span>
              </span>
            ),
          };
        })}
        onChange={(vibe) => {
          if (vibe !== '') onChange({ ...purpose, vibe });
        }}
      />
      {purpose.vibe === undefined ? null : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            onChange({ ...purpose, vibe: undefined });
            box.current?.querySelector<HTMLInputElement>('input[type="radio"]')?.focus();
          }}
          className="min-h-11 justify-self-start rounded-lg px-2 text-xs font-semibold text-text-2 underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          {t(locale, 'vibeClear')}
        </button>
      )}
    </div>
  );
}

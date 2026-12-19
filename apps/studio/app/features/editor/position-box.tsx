import { createTranslator, studio, type Locale } from '@marea/i18n';
import { Field } from '@marea/ui';
import { useId, useState, type ReactNode, type RefObject } from 'react';
import { Hint, PANEL_BUTTON } from './nav-fields.tsx';
import { STEP } from './part-move.ts';

const t = createTranslator(studio);

const NUDGES = [
  { key: 'ArrowLeft', label: 'partNudgeLeft', icon: '←' },
  { key: 'ArrowUp', label: 'partNudgeUp', icon: '↑' },
  { key: 'ArrowDown', label: 'partNudgeDown', icon: '↓' },
  { key: 'ArrowRight', label: 'partNudgeRight', icon: '→' },
] as const;

export type NudgeKey = (typeof NUDGES)[number]['key'];

interface PositionField {
  key: string;
  label: string;
  value: number;
  onCommit: (value: number) => void;
}

interface PositionBoxProps {
  locale: Locale;
  title: string;
  hint: string;
  fields: readonly PositionField[];
  first?: RefObject<HTMLInputElement | null>;
  onNudge: (key: NudgeKey, far: boolean) => void;
  children?: ReactNode;
}

interface NumberFieldProps {
  field: PositionField;
  step: number;
  describedBy?: string | undefined;
  inputRef?: RefObject<HTMLInputElement | null> | undefined;
}

export function NumberField({ field, step, describedBy, inputRef }: Readonly<NumberFieldProps>) {
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    const text = draft?.trim() ?? '';
    setDraft(null);
    const value = Number(text);
    if (text !== '' && Number.isInteger(value) && value !== field.value) field.onCommit(value);
  };

  return (
    <Field
      ref={inputRef}
      label={field.label}
      type="number"
      step={step}
      aria-describedby={describedBy}
      value={draft ?? String(field.value)}
      onChange={(event) => {
        setDraft(event.target.value);
      }}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        commit();
      }}
    />
  );
}

export function PositionBox({
  locale,
  title,
  hint,
  fields,
  first,
  onNudge,
  children,
}: Readonly<PositionBoxProps>) {
  const labelId = useId();
  const hintId = useId();

  return (
    <div
      role="group"
      aria-labelledby={labelId}
      className="grid min-w-0 gap-2.5 rounded-xl bg-s2 p-3"
    >
      <span id={labelId} className="text-[12.5px] font-semibold">
        {title}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {NUDGES.map(({ key, label, icon }) => (
          <button
            key={key}
            type="button"
            aria-label={t(locale, label)}
            aria-describedby={hintId}
            title={t(locale, label)}
            onClick={(event) => {
              onNudge(key, event.shiftKey);
            }}
            className={`w-8 ${PANEL_BUTTON}`}
          >
            <span aria-hidden="true">{icon}</span>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(88px,1fr))] gap-2">
        {fields.map((field, index) => (
          <NumberField
            key={field.key}
            field={field}
            step={STEP}
            describedBy={hintId}
            inputRef={index === 0 ? first : undefined}
          />
        ))}
      </div>
      <Hint id={hintId}>{hint}</Hint>
      {children}
    </div>
  );
}

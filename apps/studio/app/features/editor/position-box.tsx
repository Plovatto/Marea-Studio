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

export interface PositionField {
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

export function PositionBox({
  locale,
  title,
  hint,
  fields,
  first,
  onNudge,
  children,
}: Readonly<PositionBoxProps>) {
  const [draft, setDraft] = useState<{ key: string; text: string } | null>(null);
  const labelId = useId();
  const hintId = useId();

  const commit = (field: PositionField) => {
    const text = draft?.key === field.key ? draft.text.trim() : '';
    setDraft(null);
    const value = Number(text);
    if (text !== '' && Number.isInteger(value)) field.onCommit(value);
  };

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
          <Field
            key={field.key}
            ref={index === 0 ? first : undefined}
            label={field.label}
            type="number"
            step={STEP}
            aria-describedby={hintId}
            value={draft?.key === field.key ? draft.text : String(field.value)}
            onChange={(event) => {
              setDraft({ key: field.key, text: event.target.value });
            }}
            onBlur={() => {
              commit(field);
            }}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              commit(field);
            }}
          />
        ))}
      </div>
      <Hint id={hintId}>{hint}</Hint>
      {children}
    </div>
  );
}

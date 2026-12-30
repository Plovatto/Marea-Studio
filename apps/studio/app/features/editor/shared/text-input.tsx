import { createTranslator, studio, type Locale } from '@marea/i18n';
import { Field, TextArea } from '@marea/ui';
import { useId, useState } from 'react';

const t = createTranslator(studio);

interface TextInputProps {
  label: string;
  value: string;
  multiline?: boolean;
  bare?: boolean | undefined;
  inputMode?: 'decimal';
  hint?: (text: string) => string | undefined;
  onEdit: (value: string) => string | undefined;
  onDone: () => void;
}

export function TextInput({
  label,
  value,
  multiline,
  bare,
  inputMode,
  hint,
  onEdit,
  onDone,
}: Readonly<TextInputProps>) {
  const id = useId();
  const [draft, setDraft] = useState<{ text: string; error: string | undefined } | null>(null);
  const shown = draft?.text ?? value;
  const props = {
    label,
    value: shown,
    error: draft?.error,
    hint: hint?.(shown),
    onChange: (event: { target: { value: string } }) => {
      const text = event.target.value;
      setDraft({ text, error: onEdit(text) });
    },
    onBlur: () => {
      setDraft(null);
      onDone();
    },
  };
  if (bare) {
    const errorId = `${id}-error`;
    return (
      <div className="min-w-0 flex-1">
        <input
          aria-label={label}
          value={props.value}
          aria-invalid={draft?.error ? true : undefined}
          aria-describedby={draft?.error ? errorId : undefined}
          onChange={props.onChange}
          onBlur={props.onBlur}
          className="h-10 w-full min-w-0 rounded-[10px] border border-line bg-surface px-[11px] text-[13.5px] outline-none focus-visible:outline-2 focus-visible:outline-ink aria-invalid:border-2 aria-invalid:border-ink"
        />
        {draft?.error ? (
          <p id={errorId} className="mt-1 text-sm font-semibold">
            {draft.error}
          </p>
        ) : null}
      </div>
    );
  }
  return multiline ? <TextArea {...props} /> : <Field {...props} inputMode={inputMode} />;
}

export const textLength = (text: string) => Array.from(text.normalize('NFC').trim()).length;

export function textError(
  locale: Locale,
  text: string,
  { min, max }: Readonly<{ min: number; max: number }>,
) {
  const length = textLength(text);
  if (length < min) return t(locale, 'errorRequired');
  if (length > max) return t(locale, 'errorTooLong', { max });
  return undefined;
}

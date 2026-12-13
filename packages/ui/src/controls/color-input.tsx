import { colorSchema } from '@marea/schema';
import { useState } from 'react';
import { boxStyle, inputStyle, Labeled } from './labeled.tsx';

interface ColorInputProps {
  label: string;
  errorMessage: string;
  value: string;
  onChange: (value: string) => void;
}

export function ColorInput({ label, errorMessage, value, onChange }: Readonly<ColorInputProps>) {
  const [draft, setDraft] = useState(value);
  const [shown, setShown] = useState(value);
  if (shown !== value) {
    setShown(value);
    setDraft(value);
  }

  const edit = (next: string) => {
    setDraft(next);
    const parsed = colorSchema.safeParse(next);
    if (parsed.success) onChange(parsed.data);
  };
  const error = colorSchema.safeParse(draft).success ? undefined : errorMessage;

  return (
    <Labeled label={label} error={error}>
      {(control) => (
        <div className="flex gap-2">
          <input
            type="color"
            aria-label={label}
            className={`${boxStyle} h-auto w-12 shrink-0 p-1`}
            value={value.toLowerCase()}
            onChange={(event) => {
              edit(event.target.value);
            }}
          />
          <input
            {...control}
            className={inputStyle}
            value={draft}
            spellCheck={false}
            autoComplete="off"
            onChange={(event) => {
              edit(event.target.value);
            }}
          />
        </div>
      )}
    </Labeled>
  );
}

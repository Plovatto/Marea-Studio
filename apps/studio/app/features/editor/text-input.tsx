import { createTranslator, studio, type Locale } from '@marea/i18n';
import { Field, TextArea } from '@marea/ui';
import { useState } from 'react';

const t = createTranslator(studio);

interface TextInputProps {
  label: string;
  value: string;
  multiline?: boolean;
  inputMode?: 'decimal';
  onEdit: (value: string) => string | undefined;
  onDone: () => void;
}

export function TextInput({
  label,
  value,
  multiline,
  inputMode,
  onEdit,
  onDone,
}: Readonly<TextInputProps>) {
  const [draft, setDraft] = useState<{ text: string; error: string | undefined } | null>(null);
  const props = {
    label,
    value: draft?.text ?? value,
    error: draft?.error,
    onChange: (event: { target: { value: string } }) => {
      const text = event.target.value;
      setDraft({ text, error: onEdit(text) });
    },
    onBlur: () => {
      setDraft(null);
      onDone();
    },
  };
  return multiline ? <TextArea {...props} /> : <Field {...props} inputMode={inputMode} />;
}

export function textError(
  locale: Locale,
  text: string,
  { min, max }: Readonly<{ min: number; max: number }>,
) {
  const length = Array.from(text.normalize('NFC').trim()).length;
  if (length < min) return t(locale, 'errorRequired');
  if (length > max) return t(locale, 'errorTooLong', { max });
  return undefined;
}

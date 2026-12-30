import { createTranslator, studio, type Locale } from '@marea/i18n';
import type { FormField } from '@marea/schema';
import { memo, useEffect } from 'react';
import { valueAt } from './items.ts';
import { textError, TextInput } from './text-input.tsx';
import { useAfterPaint } from './use-after-paint.ts';
import { useLatest, useStableHandlers } from './use-latest.ts';

const t = createTranslator(studio);

export const LABELS = {
  title: 'fieldTitle',
  subtitle: 'fieldSubtitle',
  eyebrow: 'fieldEyebrow',
  label: 'fieldLabel',
  cta: 'fieldMainButton',
  cta2: 'fieldSecondButton',
  button: 'fieldButton',
  consent: 'fieldConsent',
  'button.text': 'fieldButton',
  name: 'fieldPlanName',
  text: 'fieldText',
  question: 'fieldQuestion',
  answer: 'fieldAnswer',
  author: 'fieldSignature',
  role: 'fieldRole',
  features: 'fieldFeatures',
  reveal: 'fieldReveal',
  prize: 'fieldPrize',
  before: 'fieldBefore',
  after: 'fieldAfter',
  endText: 'fieldEndText',
} as const;

export const isLabelled = (key: string): key is keyof typeof LABELS => Object.hasOwn(LABELS, key);

const toLines = (text: string) =>
  text
    .split('\n')
    .map((entry) => entry.trim())
    .filter(Boolean);

interface FormFieldsProps {
  locale: Locale;
  fields: readonly FormField[];
  values: object;
  onEdit: (path: readonly string[], value: unknown) => void;
  onDone: () => void;
}

interface Edit {
  path: readonly string[];
  value: unknown;
}

interface FieldInputProps {
  locale: Locale;
  field: FormField;
  label: string;
  value: string;
  schedule: (edit: Edit) => void;
  done: () => void;
}

const FieldInput = memo(function FieldInput({
  locale,
  field,
  label,
  value,
  schedule,
  done,
}: Readonly<FieldInputProps>) {
  const { maxLines } = field;
  return (
    <TextInput
      label={label}
      value={value}
      multiline={field.multiline || maxLines !== undefined}
      onDone={done}
      onEdit={(text) => {
        if (maxLines === undefined) {
          schedule({ path: field.path, value: text });
          return textError(locale, text, field);
        }
        const lines = toLines(text);
        schedule({ path: field.path, value: lines });
        const fits =
          lines.length <= maxLines && lines.every((entry) => !textError(locale, entry, field));
        return fits ? undefined : t(locale, 'errorLines', { max: maxLines, length: field.max });
      }}
    />
  );
});

export function FormFields({ locale, fields, values, onEdit, onDone }: Readonly<FormFieldsProps>) {
  const queue = useAfterPaint<Edit>(({ path, value }) => {
    onEdit(path, value);
  });
  const handlers = useStableHandlers({
    schedule: (edit: Edit) => {
      queue.schedule(edit);
    },
    done: () => {
      queue.flush();
      onDone();
    },
  });
  const latestQueue = useLatest(queue);
  useEffect(
    () => () => {
      latestQueue.current.flush();
    },
    [latestQueue],
  );
  return fields.map((field) => {
    const key = field.path.join('.');
    if (!isLabelled(key)) return null;
    const stored = valueAt(values, field.path) as string | string[] | undefined;
    return (
      <FieldInput
        key={key}
        locale={locale}
        field={field}
        label={t(locale, LABELS[key])}
        value={Array.isArray(stored) ? stored.join('\n') : (stored ?? '')}
        schedule={handlers.schedule}
        done={handlers.done}
      />
    );
  });
}

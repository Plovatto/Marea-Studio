import { createTranslator, studio, type Locale } from '@marea/i18n';
import type { FormField } from '@marea/schema';
import { valueAt } from './items.ts';
import { textError, TextInput } from './text-input.tsx';

const t = createTranslator(studio);

export const LABELS = {
  title: 'fieldTitle',
  subtitle: 'fieldSubtitle',
  eyebrow: 'fieldEyebrow',
  cta: 'fieldMainButton',
  cta2: 'fieldSecondButton',
  button: 'fieldButton',
  'button.text': 'fieldButton',
  name: 'fieldPlanName',
  text: 'fieldText',
  question: 'fieldQuestion',
  answer: 'fieldAnswer',
  author: 'fieldSignature',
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

export function FormFields({ locale, fields, values, onEdit, onDone }: Readonly<FormFieldsProps>) {
  return fields.map((field) => {
    const key = field.path.join('.');
    if (!isLabelled(key)) return null;
    const stored = valueAt(values, field.path) as string | string[] | undefined;
    const { maxLines } = field;
    return (
      <TextInput
        key={key}
        label={t(locale, LABELS[key])}
        value={Array.isArray(stored) ? stored.join('\n') : (stored ?? '')}
        multiline={field.multiline || maxLines !== undefined}
        onDone={onDone}
        onEdit={(text) => {
          if (maxLines === undefined) {
            onEdit(field.path, text);
            return textError(locale, text, field);
          }
          const lines = toLines(text);
          onEdit(field.path, lines);
          const fits =
            lines.length <= maxLines && lines.every((entry) => !textError(locale, entry, field));
          return fits ? undefined : t(locale, 'errorLines', { max: maxLines, length: field.max });
        }}
      />
    );
  });
}

import { createTranslator, studio, type Locale } from '@marea/i18n';
import { CONTACT_FIELD_TYPES } from '@marea/schema';
import { Select } from '@marea/ui';
import { emailTaken, lastRequired, requiredHintId, type ContactField } from '../shared/index.ts';

const t = createTranslator(studio);

const TYPE_KEYS = {
  name: 'contactTypeName',
  email: 'contactTypeEmail',
  phone: 'contactTypePhone',
  text: 'contactTypeText',
  long_text: 'contactTypeLongText',
} as const;

interface ContactFieldControlsProps {
  locale: Locale;
  field: ContactField;
  fields: readonly ContactField[];
  emailHintId: string;
  onSet: (path: readonly string[], value: unknown) => void;
}

export function ContactFieldControls({
  locale,
  field,
  fields,
  emailHintId,
  onSet,
}: Readonly<ContactFieldControlsProps>) {
  const taken = emailTaken(fields, field);
  const locked = lastRequired(fields, field);
  return (
    <>
      <Select
        label={t(locale, 'fieldContactType')}
        value={field.type}
        options={CONTACT_FIELD_TYPES.filter((type) => type !== 'email' || !taken).map((type) => ({
          value: type,
          label: t(locale, TYPE_KEYS[type]),
        }))}
        describedBy={taken ? emailHintId : undefined}
        onChange={(type) => {
          onSet(['type'], type);
        }}
      />
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={field.required}
          disabled={locked}
          aria-describedby={locked ? requiredHintId(field) : undefined}
          onChange={(event) => {
            onSet(['required'], event.target.checked);
          }}
        />
        {t(locale, 'fieldRequired')}
      </label>
      {locked ? (
        <p id={requiredHintId(field)} className="text-sm">
          {t(locale, 'contactNeedsRequired')}
        </p>
      ) : null}
    </>
  );
}

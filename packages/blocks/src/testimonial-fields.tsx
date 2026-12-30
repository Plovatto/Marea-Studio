import { createSiteTranslator, type Locale } from '@marea/i18n';
import { LIMITS } from '@marea/schema/values';

type Choice = 'show' | 'hide';

const own = createSiteTranslator('testimonialSend');

export interface TestimonialTexts {
  nameLabel: string;
  roleLabel: string;
  textLabel: string;
  legend: string;
  showName: string;
  hideName: string;
}

export const textsOf = (lang: Locale): TestimonialTexts => ({
  nameLabel: own(lang, 'nameLabel'),
  roleLabel: own(lang, 'roleLabel'),
  textLabel: own(lang, 'textLabel'),
  legend: own(lang, 'permissionLegend'),
  showName: own(lang, 'showName'),
  hideName: own(lang, 'hideName'),
});

export interface TestimonialValues {
  author: string;
  role: string;
  text: string;
  choice: Choice | null;
}

export type Wrong = Readonly<Partial<Record<keyof TestimonialValues, string>>>;

interface LiveTestimonial {
  values: TestimonialValues;
  wrong: Wrong;
  disabled: boolean;
  onChange: (patch: Partial<TestimonialValues>) => void;
}

interface FieldsProps {
  sectionId: string;
  texts: TestimonialTexts;
  live?: LiveTestimonial | undefined;
}

const CHOICES = ['show', 'hide'] as const;

export const controlId = (sectionId: string, field: keyof TestimonialValues) =>
  `${sectionId}-t-${field}`;

export const codePoints = (value: string) => Array.from(value).length;

export const LIMIT_OF = {
  author: LIMITS.signature,
  role: LIMITS.signature,
  text: LIMITS.text,
} as const;

interface TextFieldProps {
  id: string;
  label: string;
  required: boolean;
  multiline: boolean;
  value: string | undefined;
  message: string | undefined;
  onChange: ((value: string) => void) | undefined;
}

function TextField({
  id,
  label,
  required,
  multiline,
  value,
  message,
  onChange,
}: Readonly<TextFieldProps>) {
  const shared = {
    className: 'mb-contact-input',
    id,
    name: id,
    required,
    'aria-invalid': message === undefined ? undefined : true,
    'aria-describedby': message === undefined ? undefined : `${id}-error`,
    ...(onChange && value !== undefined
      ? {
          value,
          onChange: (event: { target: { value: string } }) => {
            onChange(event.target.value);
          },
        }
      : {}),
  };
  return (
    <div className="mb-contact-field">
      <label className="mb-contact-label" htmlFor={id}>
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </label>
      {multiline ? (
        <textarea {...shared} rows={5} />
      ) : (
        <input {...shared} type="text" autoComplete="off" />
      )}
      {message === undefined ? null : (
        <p className="mb-contact-error" id={`${id}-error`}>
          {message}
        </p>
      )}
    </div>
  );
}

export function TestimonialFields({ sectionId, texts, live }: Readonly<FieldsProps>) {
  const choiceId = controlId(sectionId, 'choice');
  const message = live?.wrong.choice;
  const change = (field: 'author' | 'role' | 'text') =>
    live
      ? (value: string) => {
          live.onChange({ [field]: value });
        }
      : undefined;
  return (
    <fieldset className="mb-contact-fields" disabled={live?.disabled ?? true}>
      <TextField
        id={controlId(sectionId, 'author')}
        label={texts.nameLabel}
        required
        multiline={false}
        value={live?.values.author}
        message={live?.wrong.author}
        onChange={change('author')}
      />
      <TextField
        id={controlId(sectionId, 'role')}
        label={texts.roleLabel}
        required={false}
        multiline={false}
        value={live?.values.role}
        message={live?.wrong.role}
        onChange={change('role')}
      />
      <TextField
        id={controlId(sectionId, 'text')}
        label={texts.textLabel}
        required
        multiline
        value={live?.values.text}
        message={live?.wrong.text}
        onChange={change('text')}
      />
      <fieldset
        className="mb-testimonial-choices"
        aria-describedby={message === undefined ? undefined : `${choiceId}-error`}
      >
        <legend>
          {texts.legend}
          <span aria-hidden="true"> *</span>
        </legend>
        {CHOICES.map((choice) => (
          <label key={choice} className="mb-testimonial-choice">
            <input
              id={choice === 'show' ? choiceId : undefined}
              type="radio"
              name={choiceId}
              value={choice}
              required
              aria-invalid={message === undefined ? undefined : true}
              {...(live
                ? {
                    checked: live.values.choice === choice,
                    onChange: () => {
                      live.onChange({ choice });
                    },
                  }
                : {})}
            />
            <span>{choice === 'show' ? texts.showName : texts.hideName}</span>
          </label>
        ))}
        {message === undefined ? null : (
          <p className="mb-contact-error" id={`${choiceId}-error`}>
            {message}
          </p>
        )}
      </fieldset>
    </fieldset>
  );
}

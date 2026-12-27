import { LIMITS, SUBSCRIBER_LIMITS } from '@marea/schema/values';
import { Text } from './text.tsx';
import type { BlockProps } from './types.ts';

type Item = BlockProps<'contact'>['section']['items'][number];

type FieldType = Item['type'];

const INPUT_TYPES = {
  name: { type: 'text', autoComplete: 'name' },
  email: { type: 'email', autoComplete: 'email' },
  phone: { type: 'tel', autoComplete: 'tel' },
  text: { type: 'text', autoComplete: 'off' },
} as const satisfies Record<Exclude<FieldType, 'long_text'>, object>;

const MAX_LENGTH = {
  name: LIMITS.contactName,
  email: SUBSCRIBER_LIMITS.email,
  phone: LIMITS.contactPhoneMax,
  text: LIMITS.contactText,
  long_text: LIMITS.contactLongText,
} as const satisfies Record<FieldType, number>;

interface LiveFields {
  values: Readonly<Record<string, string>>;
  invalid: readonly string[];
  message: string;
  disabled: boolean;
  onChange: (id: string, value: string) => void;
}

interface ControlProps {
  item: Item;
  id: string;
  live: LiveFields | undefined;
}

function Control({ item, id, live }: Readonly<ControlProps>) {
  const wrong = live?.invalid.includes(item.id) === true;
  const shared = {
    className: 'mb-contact-input',
    id,
    name: id,
    required: item.required,
    'aria-invalid': wrong || undefined,
    'aria-describedby': wrong ? `${id}-error` : undefined,
    ...(live
      ? {
          maxLength: MAX_LENGTH[item.type],
          value: live.values[item.id] ?? '',
          onChange: (event: { target: { value: string } }) => {
            live.onChange(item.id, event.target.value);
          },
        }
      : {}),
  };
  if (item.type === 'long_text') return <textarea {...shared} rows={4} />;
  const { type, autoComplete } = INPUT_TYPES[item.type];
  return <input {...shared} type={type} autoComplete={autoComplete} />;
}

interface FieldListProps {
  sectionId: string;
  items: readonly Item[];
  live?: LiveFields | undefined;
}

export function FieldList({ sectionId, items, live }: Readonly<FieldListProps>) {
  return (
    <fieldset className="mb-contact-fields" disabled={live?.disabled ?? true}>
      {items.map((item) => {
        const controlId = `${sectionId}-${item.id}`;
        return (
          <div key={item.id} className="mb-contact-field" data-type={item.type}>
            <label className="mb-contact-label" htmlFor={controlId}>
              <Text as="span" value={item.label} mark={{ field: 'label', item: item.id }} />
              {item.required ? <span aria-hidden="true"> *</span> : null}
            </label>
            <Control item={item} id={controlId} live={live} />
            {live?.invalid.includes(item.id) ? (
              <p className="mb-contact-error" id={`${controlId}-error`}>
                {live.message}
              </p>
            ) : null}
          </div>
        );
      })}
    </fieldset>
  );
}

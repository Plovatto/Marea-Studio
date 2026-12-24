import type { Locale } from '@marea/i18n';
import { hostsSection } from '@marea/schema';
import { ActionLink } from './action-link.tsx';
import { Heading } from './heading.tsx';
import { translate } from './labels.ts';
import { Text } from './text.tsx';
import type { BlockProps } from './types.ts';

type FieldType = BlockProps<'contact'>['section']['items'][number]['type'];

const INPUT_TYPES = {
  name: { type: 'text', autoComplete: 'name' },
  email: { type: 'email', autoComplete: 'email' },
  phone: { type: 'tel', autoComplete: 'tel' },
  text: { type: 'text', autoComplete: 'off' },
} as const satisfies Record<Exclude<FieldType, 'long_text'>, object>;

interface ControlProps {
  type: FieldType;
  id: string;
  required: boolean;
}

function Control({ type, id, required }: Readonly<ControlProps>) {
  if (type === 'long_text') {
    return <textarea className="mb-contact-input" id={id} name={id} rows={4} required={required} />;
  }
  const { type: inputType, autoComplete } = INPUT_TYPES[type];
  return (
    <input
      className="mb-contact-input"
      id={id}
      name={id}
      type={inputType}
      autoComplete={autoComplete}
      required={required}
    />
  );
}

export function ContactBlock({
  section,
  site,
  lang,
}: Readonly<BlockProps<'contact'> & { lang: Locale }>) {
  const { content, hide, offsets, items, id } = section;
  const live = site.apps !== undefined && hostsSection(site.apps, 'contact_form', id);
  return (
    <div className="mb-stack">
      <Heading content={content} hide={hide} offsets={offsets} />
      {live && !hide.itens ? (
        <div className="mb-items mb-card mb-contact" data-style={site.theme.card}>
          <fieldset className="mb-contact-fields" disabled>
            {items.map((item) => {
              const controlId = `${id}-${item.id}`;
              return (
                <div key={item.id} className="mb-contact-field" data-type={item.type}>
                  <label className="mb-contact-label" htmlFor={controlId}>
                    <Text as="span" value={item.label} mark={{ field: 'label', item: item.id }} />
                    {item.required ? <span aria-hidden="true"> *</span> : null}
                  </label>
                  <Control type={item.type} id={controlId} required={item.required} />
                </div>
              );
            })}
          </fieldset>
          <div className="mb-actions">
            <ActionLink
              text={content.button}
              target={undefined}
              look={site.theme.button}
              theme={site.theme}
              still
              mark={{ field: 'button', focusable: false }}
            />
          </div>
          <p className="mb-contact-note">{translate(lang, 'contact.preview')}</p>
        </div>
      ) : null}
    </div>
  );
}

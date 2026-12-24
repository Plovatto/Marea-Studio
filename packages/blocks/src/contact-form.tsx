import type { Locale } from '@marea/i18n';
import { hostsSection } from '@marea/schema';
import { useContext } from 'react';
import { ActionLink } from './action-link.tsx';
import { FieldList } from './contact-fields.tsx';
import { ContactLive } from './contact-live.tsx';
import { Heading } from './heading.tsx';
import { translate } from './labels.ts';
import { SubscribeFrame } from './subscribe-frame.ts';
import type { BlockProps } from './types.ts';

function ContactPreview({
  section,
  site,
  lang,
}: Readonly<BlockProps<'contact'> & { lang: Locale }>) {
  const { content, items, id } = section;
  return (
    <div className="mb-items mb-card mb-contact" data-style={site.theme.card}>
      <FieldList sectionId={id} items={items} />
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
  );
}

function ContactBody({ section, site, lang }: Readonly<BlockProps<'contact'> & { lang: Locale }>) {
  const frame = useContext(SubscribeFrame);
  return frame === undefined ? (
    <ContactPreview section={section} site={site} lang={lang} />
  ) : (
    <ContactLive section={section} theme={site.theme} lang={lang} frame={frame} />
  );
}

export function ContactBlock({
  section,
  site,
  lang,
}: Readonly<BlockProps<'contact'> & { lang: Locale }>) {
  const { content, hide, offsets, id } = section;
  const live = site.apps !== undefined && hostsSection(site.apps, 'contact_form', id);
  return (
    <div className="mb-stack">
      <Heading content={content} hide={hide} offsets={offsets} />
      {live && !hide.itens ? <ContactBody section={section} site={site} lang={lang} /> : null}
    </div>
  );
}

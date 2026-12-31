import type { Locale } from '@marea/i18n';
import { FieldList } from './contact-fields.tsx';
import { HostedSection, PreviewAction } from './hosted-section.tsx';
import { translate } from './labels.ts';
import { ContactLive } from './parts.tsx';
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
      <PreviewAction text={content.button} theme={site.theme} />
      <p className="mb-contact-note">{translate(lang, 'contact.preview')}</p>
    </div>
  );
}

export function ContactBlock({
  section,
  site,
  lang,
}: Readonly<BlockProps<'contact'> & { lang: Locale }>) {
  return (
    <HostedSection
      section={section}
      apps={site.apps}
      app="contact_form"
      preview={<ContactPreview section={section} site={site} lang={lang} />}
      live={(frame) => (
        <ContactLive section={section} theme={site.theme} lang={lang} frame={frame} />
      )}
    />
  );
}

import type { Locale } from '@marea/i18n';
import { hostsSection } from '@marea/schema';
import { FieldList } from './contact-fields.tsx';
import { ContactLive } from './contact-live.tsx';
import { HostedSection, PreviewAction } from './hosted-section.tsx';
import { translate } from './labels.ts';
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
  const { content, hide, offsets, id } = section;
  return (
    <HostedSection
      content={content}
      hide={hide}
      offsets={offsets}
      hosted={site.apps !== undefined && hostsSection(site.apps, 'contact_form', id)}
      preview={<ContactPreview section={section} site={site} lang={lang} />}
      live={(frame) => (
        <ContactLive section={section} theme={site.theme} lang={lang} frame={frame} />
      )}
    />
  );
}

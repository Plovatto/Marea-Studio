import { createTranslator, newsletterSend, type Locale } from '@marea/i18n';
import { hostsSection } from '@marea/schema';
import { HostedSection, PreviewAction } from './hosted-section.tsx';
import { translate } from './labels.ts';
import { NewsletterFields } from './newsletter-fields.tsx';
import { NewsletterLive } from './newsletter-live.tsx';
import type { BlockProps } from './types.ts';

const t = createTranslator(newsletterSend);

type NewsletterProps = Readonly<BlockProps<'newsletter'> & { lang: Locale }>;

function NewsletterPreview({ section, site, lang }: NewsletterProps) {
  const { content, id } = section;
  return (
    <div className="mb-items mb-card mb-contact" data-style={site.theme.card}>
      <NewsletterFields
        sectionId={id}
        consent={content.consent}
        emailLabel={t(lang, 'emailLabel')}
      />
      <PreviewAction text={content.button} theme={site.theme} />
      <p className="mb-contact-note">{translate(lang, 'newsletter.preview')}</p>
    </div>
  );
}

export function NewsletterBlock({ section, site, lang }: NewsletterProps) {
  const { content, hide, offsets, id } = section;
  return (
    <HostedSection
      content={content}
      hide={hide}
      offsets={offsets}
      hosted={site.apps !== undefined && hostsSection(site.apps, 'mailing_list', id)}
      preview={<NewsletterPreview section={section} site={site} lang={lang} />}
      live={(frame) => (
        <NewsletterLive section={section} theme={site.theme} lang={lang} frame={frame} />
      )}
    />
  );
}

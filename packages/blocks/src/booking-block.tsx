import type { Locale } from '@marea/i18n';
import { hostsSection } from '@marea/schema';
import { HostedSection, PreviewAction } from './hosted-section.tsx';
import { BookingLive } from './booking-live.tsx';
import { minutesText } from './booking-format.ts';
import { translate } from './labels.ts';
import type { BlockProps } from './types.ts';

type BookingProps = Readonly<BlockProps<'booking'> & { lang: Locale }>;

function BookingPreview({ section, site, lang }: BookingProps) {
  const services = site.apps?.booking?.config.services ?? [];
  return (
    <div className="mb-items mb-card mb-contact" data-style={site.theme.card}>
      <ul className="mb-contact-fields">
        {services.map((service) => (
          <li key={service.id} className="mb-contact-label">
            {service.name} · {minutesText(lang, service.minutes)}
          </li>
        ))}
      </ul>
      <PreviewAction text={section.content.button} theme={site.theme} />
      <p className="mb-contact-note">{translate(lang, 'booking.preview')}</p>
    </div>
  );
}

export function BookingBlock({ section, site, lang }: BookingProps) {
  const { content, hide, offsets, id } = section;
  const config = site.apps?.booking?.config;
  return (
    <HostedSection
      content={content}
      hide={hide}
      offsets={offsets}
      hosted={site.apps !== undefined && hostsSection(site.apps, 'booking', id)}
      preview={<BookingPreview section={section} site={site} lang={lang} />}
      live={(frame) =>
        config?.ownerSaved === true ? (
          <BookingLive
            section={section}
            config={config}
            theme={site.theme}
            lang={lang}
            frame={frame}
          />
        ) : null
      }
    />
  );
}

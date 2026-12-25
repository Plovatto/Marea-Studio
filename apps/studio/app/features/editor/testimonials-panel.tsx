import { createTranslator, testimonials as testimonialsCatalog, type Locale } from '@marea/i18n';
import { APP_SECTION_TYPES, type Site } from '@marea/schema';
import { AppSettings, HostedAppFrame } from './app-frame.tsx';

const t = createTranslator(testimonialsCatalog);

interface PanelProps {
  locale: Locale;
  site: Site;
  actions: { onEnable: () => void; onDisable: () => void };
  onBack: () => void;
}

export function TestimonialRequestsPanel({ locale, site, actions, onBack }: Readonly<PanelProps>) {
  return (
    <HostedAppFrame
      locale={locale}
      texts={t}
      site={site}
      entry={site.apps.testimonial_requests}
      sectionType={APP_SECTION_TYPES.testimonial_requests}
      actions={actions}
      onBack={onBack}
      note={t(locale, 'note')}
    >
      {(_config, hostName) => (
        <AppSettings locale={locale} title={t(locale, 'settings')} hostName={hostName}>
          <p className="text-muted">{t(locale, 'hint')}</p>
        </AppSettings>
      )}
    </HostedAppFrame>
  );
}

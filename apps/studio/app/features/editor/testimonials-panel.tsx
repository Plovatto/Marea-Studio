import { createTranslator, testimonials as testimonialsCatalog, type Locale } from '@marea/i18n';
import { APP_SECTION_TYPES, type Site } from '@marea/schema';
import { NotedHostedPanel } from './noted-panel.tsx';

const t = createTranslator(testimonialsCatalog);

interface PanelProps {
  locale: Locale;
  site: Site;
  actions: { onEnable: () => void; onDisable: () => void };
  onBack: () => void;
}

export function TestimonialRequestsPanel({ site, ...rest }: Readonly<PanelProps>) {
  return (
    <NotedHostedPanel
      {...rest}
      texts={t}
      site={site}
      entry={site.apps.testimonial_requests}
      sectionType={APP_SECTION_TYPES.testimonial_requests}
    />
  );
}

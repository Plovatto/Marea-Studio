import { createTranslator, testimonialSend, type Locale } from '@marea/i18n';
import { useContext } from 'react';
import { ActionLink } from './action-link.tsx';
import { translate } from './labels.ts';
import { TestimonialFields } from './testimonial-fields.tsx';
import { TestimonialLive, textsOf } from './testimonial-live.tsx';
import { SubscribeFrame } from './subscribe-frame.ts';
import type { BlockProps } from './types.ts';

const t = createTranslator(testimonialSend);

interface FormProps {
  section: BlockProps<'testimonials'>['section'];
  theme: BlockProps<'testimonials'>['site']['theme'];
  lang: Locale;
}

function Preview({ section, theme, lang }: Readonly<FormProps>) {
  return (
    <div className="mb-items mb-card mb-contact" data-style={theme.card}>
      <TestimonialFields sectionId={section.id} texts={textsOf(lang)} />
      <div className="mb-actions">
        <ActionLink
          text={t(lang, 'button')}
          target={undefined}
          look={theme.button}
          theme={theme}
          still
        />
      </div>
      <p className="mb-contact-note">{translate(lang, 'testimonials.preview')}</p>
    </div>
  );
}

export function TestimonialForm(props: Readonly<FormProps>) {
  const frame = useContext(SubscribeFrame);
  const { section, theme, lang } = props;
  return (
    <div className="mb-testimonial-form">
      <h3 className="mb-testimonial-form-title">{t(lang, 'title')}</h3>
      <p className="mb-contact-note">{t(lang, 'note')}</p>
      {frame === undefined ? (
        <Preview {...props} />
      ) : (
        <TestimonialLive section={section} theme={theme} lang={lang} frame={frame} />
      )}
    </div>
  );
}

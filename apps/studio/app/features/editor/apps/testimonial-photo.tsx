import { createTranslator, studio, type Locale } from '@marea/i18n';
import { Button } from '@marea/ui';
import type { Section } from '../../../lib/sections.ts';
import { ImageUploadField } from '../shared/index.ts';
import type { UploadImage } from '../shared/index.ts';
import { setItem, testimonialOf, type Item } from '../shared/index.ts';
import type { Change } from '../move/index.ts';

const t = createTranslator(studio);

interface TestimonialPhotoProps {
  locale: Locale;
  section: Section;
  item: Item;
  change: Change;
  announce: (message: string) => void;
  upload: UploadImage;
}

export function TestimonialPhoto({
  locale,
  section,
  item,
  change,
  announce,
  upload,
}: Readonly<TestimonialPhotoProps>) {
  const testimonial = testimonialOf(section, item);
  if (!testimonial) return null;
  const { photo } = testimonial;
  const set = (value: string | undefined) => {
    change((site) => setItem(site, section.id, item.id, ['photo'], value));
  };
  return (
    <fieldset className="grid min-w-0 gap-2">
      <legend className="mb-1 text-xs font-semibold text-text-2">{t(locale, 'fieldPhoto')}</legend>
      <ImageUploadField
        locale={locale}
        label={t(locale, photo ? 'imageReplace' : 'imageUpload')}
        use="avatar"
        upload={upload}
        announce={announce}
        onUploaded={set}
      />
      {photo ? (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            set(undefined);
            announce(t(locale, 'imageRemoved'));
          }}
        >
          {t(locale, 'removeImage')}
        </Button>
      ) : null}
    </fieldset>
  );
}

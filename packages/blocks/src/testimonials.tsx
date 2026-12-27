import type { Locale } from '@marea/i18n';
import { hostsSection } from '@marea/schema/values';
import { useImageSrc } from './images.ts';
import { gridColumns, ItemList } from './item-list.tsx';
import { moved, offsetAt } from './offsets.ts';
import { TestimonialForm } from './testimonial-form.tsx';
import { Text } from './text.tsx';
import type { BlockProps } from './types.ts';

function Photo({ photo }: Readonly<{ photo: string }>) {
  const src = useImageSrc(photo);
  return (
    <img
      className="mb-testimonial-photo"
      src={src}
      alt=""
      width={48}
      height={48}
      loading="lazy"
      decoding="async"
      draggable={false}
    />
  );
}

type TestimonialsProps = Readonly<BlockProps<'testimonials'> & { lang: Locale }>;

export function Testimonials({ section, site, lang }: TestimonialsProps) {
  const { items, variant } = section;
  const hosted =
    site.apps !== undefined && hostsSection(site.apps, 'testimonial_requests', section.id);
  return (
    <ItemList
      section={section}
      as="ul"
      columns={variant === 'lista' ? 1 : gridColumns(items.length)}
      footer={
        hosted ? <TestimonialForm section={section} theme={site.theme} lang={lang} /> : undefined
      }
    >
      {items.map((item) => (
        <li
          key={item.id}
          className="mb-card mb-testimonial"
          data-style={site.theme.card}
          data-variant={variant}
          {...moved(offsetAt(section.offsets, item.id))}
        >
          <figure className="mb-testimonial-figure">
            <blockquote className="mb-testimonial-quote">
              <Text
                as="p"
                className="mb-testimonial-text"
                value={item.text}
                mark={{ field: 'text', item: item.id }}
              />
            </blockquote>
            <figcaption className="mb-testimonial-by">
              {item.photo ? <Photo photo={item.photo} /> : null}
              <span className="mb-testimonial-who">
                <Text
                  as="span"
                  className="mb-testimonial-author"
                  value={item.author}
                  mark={{ field: 'author', item: item.id }}
                />
                <Text
                  as="span"
                  className="mb-testimonial-role"
                  value={item.role}
                  mark={{ field: 'role', item: item.id }}
                />
              </span>
            </figcaption>
          </figure>
        </li>
      ))}
    </ItemList>
  );
}

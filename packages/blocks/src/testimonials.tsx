import { useImageSrc } from './images.ts';
import { gridColumns, ItemList } from './item-list.tsx';
import { Text } from './text.tsx';
import type { BlockProps } from './types.ts';

interface PhotoProps {
  photo: string;
  name: string;
}

function Photo({ photo, name }: Readonly<PhotoProps>) {
  const src = useImageSrc(photo);
  return (
    <img
      className="mb-testimonial-photo"
      src={src}
      alt={name}
      width={48}
      height={48}
      loading="lazy"
      decoding="async"
      draggable={false}
    />
  );
}

export function Testimonials({ section, site }: Readonly<BlockProps<'testimonials'>>) {
  const { items, variant } = section;
  return (
    <ItemList
      section={section}
      as="ul"
      columns={variant === 'lista' ? 1 : gridColumns(items.length)}
    >
      {items.map((item) => (
        <li
          key={item.id}
          className="mb-card mb-testimonial"
          data-style={site.theme.card}
          data-variant={variant}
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
              {item.photo ? <Photo photo={item.photo} name={item.author} /> : null}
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

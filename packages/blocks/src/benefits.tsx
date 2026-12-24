import { CardBody } from './interactive.tsx';
import { gridColumns, ItemList } from './item-list.tsx';
import { moved, offsetAt } from './offsets.ts';
import type { BlockProps } from './types.ts';

export function Benefits({ section, site }: Readonly<BlockProps<'benefits' | 'tilt_cards'>>) {
  const { items, variant } = section;
  const look = variant === 'limpo' ? 'limpo' : site.theme.card;
  return (
    <ItemList
      section={section}
      as="ul"
      columns={variant === 'lista' ? 1 : gridColumns(items.length)}
    >
      {items.map((item, index) => (
        <li
          key={item.id}
          className="mb-card"
          data-style={look}
          {...moved(offsetAt(section.offsets, item.id))}
        >
          <CardBody item={item} index={index} />
          {section.type === 'tilt_cards' ? <span className="mb-glare" aria-hidden="true" /> : null}
        </li>
      ))}
    </ItemList>
  );
}

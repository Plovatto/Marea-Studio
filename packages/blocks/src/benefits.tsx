import { gridColumns, ItemList } from './item-list.tsx';
import { Text } from './text.tsx';
import type { BlockProps } from './types.ts';

export function Benefits({ section, site }: Readonly<BlockProps<'benefits'>>) {
  const { items, variant } = section;
  const look = variant === 'limpo' ? 'limpo' : site.theme.card;
  return (
    <ItemList
      section={section}
      as="ul"
      columns={variant === 'lista' ? 1 : gridColumns(items.length)}
    >
      {items.map((item, index) => (
        <li key={item.id} className="mb-card" data-style={look}>
          <span className="mb-number" aria-hidden="true">
            {String(index + 1).padStart(2, '0')}
          </span>
          <Text
            as="h3"
            className="mb-item-title"
            value={item.title}
            mark={{ field: 'title', item: item.id }}
          />
          <Text
            as="p"
            className="mb-item-text"
            value={item.text}
            mark={{ field: 'text', item: item.id }}
          />
        </li>
      ))}
    </ItemList>
  );
}

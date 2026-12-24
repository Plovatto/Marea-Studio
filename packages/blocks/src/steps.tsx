import { gridColumns, ItemList } from './item-list.tsx';
import { moved, offsetAt } from './offsets.ts';
import { Text } from './text.tsx';
import type { BlockProps } from './types.ts';

export function Steps({ section }: Readonly<BlockProps<'how_it_works'>>) {
  const { items, variant } = section;
  return (
    <ItemList
      section={section}
      as="ol"
      columns={variant === 'lista' ? 1 : gridColumns(items.length)}
    >
      {items.map((item, index) => (
        <li key={item.id} className="mb-step" {...moved(offsetAt(section.offsets, item.id))}>
          <span className="mb-step-number" aria-hidden="true">
            {String(index + 1).padStart(2, '0')}
          </span>
          <div>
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
          </div>
        </li>
      ))}
    </ItemList>
  );
}

import { gridColumns, ItemList } from './item-list.tsx';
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
        <li key={item.id} className="mb-step">
          <span className="mb-step-number" aria-hidden="true">
            {String(index + 1).padStart(2, '0')}
          </span>
          <div>
            <h3 className="mb-item-title">{item.title}</h3>
            <Text as="p" className="mb-item-text" value={item.text} />
          </div>
        </li>
      ))}
    </ItemList>
  );
}

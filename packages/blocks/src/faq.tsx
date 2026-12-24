import { ItemList } from './item-list.tsx';
import { moved, offsetAt } from './offsets.ts';
import { Text } from './text.tsx';
import type { BlockProps } from './types.ts';

export function Faq({ section }: Readonly<BlockProps<'faq'>>) {
  return (
    <ItemList section={section} as="ul" columns={1}>
      {section.items.map((item) => (
        <li key={item.id} {...moved(offsetAt(section.offsets, item.id))}>
          <details className="mb-question">
            <summary>
              <Text
                as="span"
                value={item.question}
                mark={{ field: 'question', item: item.id, focusable: false }}
              />
              <span className="mb-sign" aria-hidden="true">
                +
              </span>
            </summary>
            <Text
              as="p"
              className="mb-item-text"
              value={item.answer}
              mark={{ field: 'answer', item: item.id }}
            />
          </details>
        </li>
      ))}
    </ItemList>
  );
}
